export type MapPointerStart = {
  pointerId: number
  x: number
  y: number
}

export type MapPointerEnd = {
  pointerId: number
  button: number
  x: number
  y: number
}

export function isPrimaryMapClick(
  start: MapPointerStart | null,
  end: MapPointerEnd,
  maxMovement = 4
): boolean {
  return (
    end.button === 0 &&
    start !== null &&
    start.pointerId === end.pointerId &&
    Math.hypot(end.x - start.x, end.y - start.y) <= maxMovement
  )
}
