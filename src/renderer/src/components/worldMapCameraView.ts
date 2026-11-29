import { normalizeCameraAngle } from './worldMapCamera.ts'

export type CameraViewRequest = {
  sequence: number
  longitude: number
  latitude: number
  zoom: number
  bearing: number
  pitch: number
  roll: number
  orbitMode?: boolean
  freeMode?: boolean
}

export type RestoredCameraViewState = {
  orbitMode: boolean
  freeMode: boolean
  unwrappedYaw: number
  unwrappedPitch: number
  rotation: { yaw: number; pitch: number; roll: number }
  freeRotation: { yaw: number; pitch: number; roll: number }
}

/** Convert a saved camera request into the state shared by the map's camera controls. */
export const getRestoredCameraViewState = (request: CameraViewRequest): RestoredCameraViewState => {
  const orbitMode = Boolean(request.orbitMode)
  const freeMode = Boolean(request.freeMode && orbitMode)

  return {
    orbitMode,
    freeMode,
    unwrappedYaw: request.longitude,
    unwrappedPitch: request.latitude,
    rotation: {
      yaw: normalizeCameraAngle(request.longitude),
      pitch: request.latitude,
      roll: normalizeCameraAngle(request.roll)
    },
    freeRotation: {
      yaw: request.bearing,
      pitch: request.pitch,
      roll: request.roll
    }
  }
}
