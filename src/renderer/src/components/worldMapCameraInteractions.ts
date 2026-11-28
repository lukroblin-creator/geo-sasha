export type CameraWheelInput = {
  deltaX: number
  deltaY: number
  deltaMode: number
  containerHeight: number
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  shiftKey: boolean
  cameraFreeMode: boolean
  cameraPanMode: boolean
}

export type CameraWheelIntent =
  | { type: 'zoom-at-cursor'; zoomOffset: number }
  | { type: 'zoom'; zoomOffset: number }
  | { type: 'pass-through' }
  | {
      type: 'rotate'
      deltaX: number
      deltaY: number
      primaryDelta: number
      axis: 'yaw' | 'pitch' | 'roll' | 'orbit'
      useFreeCamera: boolean
    }

/** Converts the configured modifier + wheel gestures into a camera action. */
export function getCameraWheelIntent(input: CameraWheelInput): CameraWheelIntent {
  const unit = input.deltaMode === 1 ? 16 : input.deltaMode === 2 ? input.containerHeight : 1
  const deltaX = input.deltaX * unit
  const deltaY = input.deltaY * unit
  const primaryDelta = Math.abs(deltaY) >= Math.abs(deltaX) ? deltaY : deltaX

  if (input.ctrlKey && !input.metaKey && !input.altKey && !input.shiftKey) {
    return { type: 'zoom-at-cursor', zoomOffset: -input.deltaY * 0.01 }
  }

  const requestsFreeCamera = input.metaKey && (input.altKey || input.ctrlKey || input.shiftKey)
  if (input.metaKey && !requestsFreeCamera) {
    return { type: 'zoom', zoomOffset: -primaryDelta * 0.0025 }
  }

  if (input.cameraPanMode && !requestsFreeCamera) return { type: 'pass-through' }

  return {
    type: 'rotate',
    deltaX,
    deltaY,
    primaryDelta,
    axis: input.altKey ? 'yaw' : input.ctrlKey ? 'pitch' : input.shiftKey ? 'roll' : 'orbit',
    useFreeCamera: input.cameraFreeMode || requestsFreeCamera
  }
}
