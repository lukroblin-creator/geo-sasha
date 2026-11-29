import { useEffect } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'

import { normalizeCameraAngle, type CameraRotation } from './worldMapCamera'
import { getCameraWheelIntent } from './worldMapCameraInteractions'

type MutableRef<T> = { current: T }

type UseWorldMapCameraWheelOptions = {
  map: MapLibreMap | null
  cameraOrbitMode: boolean
  cameraFreeMode: boolean
  cameraPanMode: boolean
  cameraControlsOpen: boolean
  cameraFreeRotationRef: MutableRef<CameraRotation>
  cameraUnwrappedYawRef: MutableRef<number>
  cameraUnwrappedPitchRef: MutableRef<number>
  cameraFreePitchRef: MutableRef<number>
  captureFreeCameraPosition: (map: MapLibreMap) => void
  applyFreeCameraRotation: (map: MapLibreMap, rotation: CameraRotation) => void
  rotateGlobeAroundItsCenter: (map: MapLibreMap, yawDelta: number, pitchDelta: number) => void
  setCameraFreeMode: (enabled: boolean) => void
  setCameraPanMode: (enabled: boolean) => void
  setCameraRotation: (rotation: CameraRotation) => void
}

/** Attach the orbit camera's wheel gestures while the map is in orbit mode. */
export function useWorldMapCameraWheel({
  map,
  cameraOrbitMode,
  cameraFreeMode,
  cameraPanMode,
  cameraControlsOpen,
  cameraFreeRotationRef,
  cameraUnwrappedYawRef,
  cameraUnwrappedPitchRef,
  cameraFreePitchRef,
  captureFreeCameraPosition,
  applyFreeCameraRotation,
  rotateGlobeAroundItsCenter,
  setCameraFreeMode,
  setCameraPanMode,
  setCameraRotation
}: UseWorldMapCameraWheelOptions): void {
  useEffect(() => {
    if (!cameraOrbitMode || !map) return

    const container = map.getCanvasContainer()
    const handleCameraWheel = (event: WheelEvent): void => {
      if ((event.target as HTMLElement | null)?.closest('.map-camera-adjustments')) return
      const intent = getCameraWheelIntent({
        deltaX: event.deltaX,
        deltaY: event.deltaY,
        deltaMode: event.deltaMode,
        containerHeight: container.clientHeight,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        shiftKey: event.shiftKey,
        cameraFreeMode,
        cameraPanMode
      })

      if (intent.type === 'zoom-at-cursor') {
        event.preventDefault()
        event.stopImmediatePropagation()
        const bounds = container.getBoundingClientRect()
        const around = map.unproject([event.clientX - bounds.left, event.clientY - bounds.top])
        map.zoomTo(map.getZoom() + intent.zoomOffset, { around, duration: 0 })
        return
      }

      if (intent.type === 'zoom') {
        event.preventDefault()
        map.zoomTo(map.getZoom() + intent.zoomOffset, { duration: 0 })
        return
      }

      if (intent.type === 'pass-through') return

      event.preventDefault()
      const useFreeCamera = intent.useFreeCamera
      if (intent.useFreeCamera && !cameraFreeMode) {
        // Freeze the camera's actual position in space before changing its view
        // direction. Reusing a geographic surface point here makes the globe
        // slide when the camera rotates.
        captureFreeCameraPosition(map)
        cameraFreeRotationRef.current = {
          yaw: map.getBearing(),
          pitch: map.getPitch(),
          roll: map.getRoll()
        }
        setCameraFreeMode(true)
        setCameraPanMode(false)
        cameraFreePitchRef.current = map.getPitch()
      }

      const next: CameraRotation = useFreeCamera
        ? { ...cameraFreeRotationRef.current }
        : {
            yaw: cameraUnwrappedYawRef.current,
            pitch: cameraUnwrappedPitchRef.current,
            roll: map.getRoll()
          }
      const sensitivity = 0.14

      if (useFreeCamera) {
        const previousPitch = cameraFreePitchRef.current
        let unwrappedPitch = previousPitch
        if (intent.axis === 'yaw') {
          next.yaw += intent.primaryDelta * sensitivity
        } else if (intent.axis === 'pitch') {
          unwrappedPitch -= intent.primaryDelta * sensitivity
        } else if (intent.axis === 'roll') {
          next.roll += intent.primaryDelta * sensitivity
        } else {
          next.yaw += intent.deltaX * sensitivity
          unwrappedPitch -= intent.deltaY * sensitivity
        }

        const wrappedPitch = ((unwrappedPitch % 360) + 360) % 360
        const halfTurnDelta = Math.floor(unwrappedPitch / 180) - Math.floor(previousPitch / 180)
        next.pitch = wrappedPitch <= 180 ? wrappedPitch : 360 - wrappedPitch
        // Keep the camera orientation continuous while representing pitches
        // outside [0, 180] with the equivalent yaw and roll.
        next.yaw += halfTurnDelta * 180
        next.roll += halfTurnDelta * 180
        cameraFreePitchRef.current = unwrappedPitch
        applyFreeCameraRotation(map, next)
      } else if (intent.axis === 'yaw') {
        rotateGlobeAroundItsCenter(map, intent.primaryDelta * sensitivity, 0)
      } else if (intent.axis === 'pitch') {
        rotateGlobeAroundItsCenter(map, 0, intent.primaryDelta * sensitivity)
      } else if (intent.axis === 'roll') {
        next.roll += intent.primaryDelta * sensitivity
        map.jumpTo({ roll: next.roll })
      } else {
        rotateGlobeAroundItsCenter(map, intent.deltaX * sensitivity, intent.deltaY * sensitivity)
      }

      if (cameraControlsOpen && useFreeCamera) {
        setCameraRotation({
          yaw: normalizeCameraAngle(map.getBearing()),
          pitch: map.getPitch(),
          roll: normalizeCameraAngle(map.getRoll())
        })
      }
    }

    container.addEventListener('wheel', handleCameraWheel, { passive: false })
    return () => container.removeEventListener('wheel', handleCameraWheel)
  }, [
    applyFreeCameraRotation,
    cameraControlsOpen,
    cameraFreeMode,
    cameraFreePitchRef,
    cameraFreeRotationRef,
    cameraOrbitMode,
    cameraPanMode,
    cameraUnwrappedPitchRef,
    cameraUnwrappedYawRef,
    captureFreeCameraPosition,
    map,
    rotateGlobeAroundItsCenter,
    setCameraFreeMode,
    setCameraPanMode,
    setCameraRotation
  ])
}
