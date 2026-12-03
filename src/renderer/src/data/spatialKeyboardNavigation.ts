export type SpatialDirection = 'left' | 'right' | 'up' | 'down'

export type SpatialBounds = {
  left: number
  right: number
  top: number
  bottom: number
}

const center = (bounds: SpatialBounds): { x: number; y: number } => ({
  x: (bounds.left + bounds.right) / 2,
  y: (bounds.top + bounds.bottom) / 2
})

export function findSpatialFocusIndex(
  current: SpatialBounds,
  candidates: readonly SpatialBounds[],
  direction: SpatialDirection
): number {
  const origin = center(current)
  let bestIndex = -1
  let bestScore = Number.POSITIVE_INFINITY

  candidates.forEach((candidate, index) => {
    const point = center(candidate)
    const dx = point.x - origin.x
    const dy = point.y - origin.y
    const primary =
      direction === 'left' ? -dx : direction === 'right' ? dx : direction === 'up' ? -dy : dy
    if (primary <= 0) return
    const cross = direction === 'left' || direction === 'right' ? Math.abs(dy) : Math.abs(dx)
    const score = primary + cross * 1.5
    if (score < bestScore) {
      bestScore = score
      bestIndex = index
    }
  })

  return bestIndex
}
