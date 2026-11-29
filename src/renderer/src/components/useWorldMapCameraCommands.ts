import { useCallback } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import type { MapRef } from 'react-map-gl/maplibre'
import type { Map as MapLibreMap } from 'maplibre-gl'

import { normalizeCameraAngle, type CameraRotation, type SavedCameraView } from './worldMapCamera'

type MutableRef<T> = { current: T }

type UseWorldMapCameraCommandsOptions = {
  mapRef: MutableRef<MapRef | null>
  cameraOrbitMode: boolean
  cameraFreeMode: boolean
  cameraRotationBeforeOrbitRef: MutableRef<SavedCameraView | null>
  cameraFreePositionRef: MutableRef<{
    longitude: number
    latitude: number
    altitude: number
  } | null>
  cameraFreeRotationRef: MutableRef<CameraRotation>
  cameraFreePitchRef: MutableRef<number>
  cameraUnwrappedYawRef: MutableRef<number>
  cameraUnwrappedPitchRef: MutableRef<number>
  setCameraOrbitMode: (enabled: boolean) => void
  setCameraFreeMode: (enabled: boolean) => void
  setCameraPanMode: (enabled: boolean) => void
  setCameraControlsOpen: Dispatch<SetStateAction<boolean>>
  setCameraRotation: (rotation: CameraRotation) => void
  captureFreeCameraPosition: (map: MapLibreMap) => void
  applyFreeCameraRotation: (map: MapLibreMap, rotation: CameraRotation) => void
  resetPerspectiveCorrection: () => void
}

/** Camera actions that coordinate MapLibre with the map's orbit-camera state. */
export function useWorldMapCameraCommands({
  mapRef,
  cameraOrbitMode,
  cameraFreeMode,
  cameraRotationBeforeOrbitRef,
  cameraFreePositionRef,
  cameraFreeRotationRef,
  cameraFreePitchRef,
  cameraUnwrappedYawRef,
  cameraUnwrappedPitchRef,
  setCameraOrbitMode,
  setCameraFreeMode,
  setCameraPanMode,
  setCameraControlsOpen,
  setCameraRotation,
  captureFreeCameraPosition,
  applyFreeCameraRotation,
  resetPerspectiveCorrection
}: UseWorldMapCameraCommandsOptions): {
  toggleCameraOrbitMode: () => void
  changeCameraAxis: (axis: keyof CameraRotation, value: number) => void
  resetCameraAnchorToEarthCenter: () => void
  toggleCameraControls: () => void
} {
  const toggleCameraOrbitMode = useCallback((): void => {
    const map = mapRef.current?.getMap()
    if (!cameraOrbitMode) {
      if (map) {
        const current: SavedCameraView = {
          yaw: map.getBearing(),
          pitch: map.getPitch(),
          roll: map.getRoll(),
          center: map.getCenter().toArray(),
          maxPitch: map.getMaxPitch()
        }
        cameraRotationBeforeOrbitRef.current = current
        cameraUnwrappedYawRef.current = current.center[0]
        cameraUnwrappedPitchRef.current = current.center[1]
        cameraFreePitchRef.current = 0
        cameraFreePositionRef.current = null
        setCameraFreeMode(false)
        setCameraRotation({
          yaw: normalizeCameraAngle(current.yaw),
          pitch: current.pitch,
          roll: normalizeCameraAngle(current.roll)
        })
        map.setMaxPitch(180)
        // A radial view keeps the globe's geometric center on the screen center.
        // Orbiting changes the camera's subpoint instead of tilting around a surface point.
        map.jumpTo({ bearing: 0, pitch: 0 })
      }
      resetPerspectiveCorrection()
      setCameraPanMode(false)
      setCameraOrbitMode(true)
      return
    }

    setCameraPanMode(false)
    setCameraFreeMode(false)
    cameraFreePositionRef.current = null
    setCameraOrbitMode(false)
    setCameraControlsOpen(false)
    const previous = cameraRotationBeforeOrbitRef.current
    cameraRotationBeforeOrbitRef.current = null
    if (map && previous) {
      const restoreMaxPitch = (): void => {
        map.setMaxPitch(previous.maxPitch)
      }
      if (map.getPitch() > previous.maxPitch) {
        map.once('moveend', restoreMaxPitch)
      } else {
        restoreMaxPitch()
      }
      map.easeTo({
        center: previous.center,
        bearing: previous.yaw,
        pitch: Math.min(previous.pitch, previous.maxPitch),
        roll: previous.roll,
        duration: 350
      })
      setCameraRotation(previous)
    }
  }, [
    cameraFreePitchRef,
    cameraFreePositionRef,
    cameraOrbitMode,
    cameraRotationBeforeOrbitRef,
    cameraUnwrappedPitchRef,
    cameraUnwrappedYawRef,
    mapRef,
    resetPerspectiveCorrection,
    setCameraControlsOpen,
    setCameraFreeMode,
    setCameraOrbitMode,
    setCameraPanMode,
    setCameraRotation
  ])

  const changeCameraAxis = useCallback(
    (axis: keyof CameraRotation, value: number): void => {
      const map = mapRef.current?.getMap()
      if (!map) return
      if (!cameraFreeMode) {
        captureFreeCameraPosition(map)
        cameraFreeRotationRef.current = {
          yaw: map.getBearing(),
          pitch: map.getPitch(),
          roll: map.getRoll()
        }
        cameraFreePitchRef.current = map.getPitch()
        setCameraFreeMode(true)
        setCameraPanMode(false)
      }
      const next = { ...cameraFreeRotationRef.current, [axis]: value }
      if (axis === 'pitch') cameraFreePitchRef.current = value
      applyFreeCameraRotation(map, next)
      setCameraRotation(next)
    },
    [
      applyFreeCameraRotation,
      cameraFreeMode,
      cameraFreePitchRef,
      cameraFreeRotationRef,
      captureFreeCameraPosition,
      mapRef,
      setCameraFreeMode,
      setCameraPanMode,
      setCameraRotation
    ]
  )

  const resetCameraAnchorToEarthCenter = useCallback((): void => {
    const map = mapRef.current?.getMap()
    if (!map) return
    const centeredRotation: CameraRotation = { yaw: 0, pitch: 0, roll: 0 }
    cameraFreePositionRef.current = null
    cameraFreeRotationRef.current = centeredRotation
    cameraFreePitchRef.current = 0
    cameraUnwrappedYawRef.current = 0
    cameraUnwrappedPitchRef.current = 0
    setCameraFreeMode(false)
    setCameraPanMode(false)
    setCameraRotation(centeredRotation)
    map.easeTo({ center: [0, 0], bearing: 0, pitch: 0, roll: 0, duration: 450 })
  }, [
    cameraFreePitchRef,
    cameraFreePositionRef,
    cameraFreeRotationRef,
    cameraUnwrappedPitchRef,
    cameraUnwrappedYawRef,
    mapRef,
    setCameraFreeMode,
    setCameraPanMode,
    setCameraRotation
  ])

  const toggleCameraControls = useCallback((): void => {
    const map = mapRef.current?.getMap()
    if (map) {
      setCameraRotation(
        cameraFreeMode
          ? {
              yaw: normalizeCameraAngle(map.getBearing()),
              pitch: map.getPitch(),
              roll: normalizeCameraAngle(map.getRoll())
            }
          : {
              yaw: normalizeCameraAngle(map.getBearing()),
              pitch: map.getPitch(),
              roll: normalizeCameraAngle(map.getRoll())
            }
      )
    }
    setCameraControlsOpen((open) => !open)
  }, [cameraFreeMode, mapRef, setCameraControlsOpen, setCameraRotation])

  return {
    toggleCameraOrbitMode,
    changeCameraAxis,
    resetCameraAnchorToEarthCenter,
    toggleCameraControls
  }
}
