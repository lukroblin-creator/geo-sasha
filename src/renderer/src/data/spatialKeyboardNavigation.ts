export type SpatialDirection = 'left' | 'right' | 'up' | 'down'
export const isLateralSpatialDirection = (direction: SpatialDirection): boolean =>
  direction === 'left' || direction === 'right'
export const spatialFocusableSelector =
  'button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'

export type SpatialBounds = {
  left: number
  right: number
  top: number
  bottom: number
}

export type CheckboxActivationTarget = {
  tagName: string
  type?: string | null
  role?: string | null
  disabled?: boolean
  ariaDisabled?: string | null
}

export function isEnterActivatableCheckbox(target: CheckboxActivationTarget): boolean {
  if (target.disabled || target.ariaDisabled === 'true') return false
  return (
    (target.tagName.toLowerCase() === 'input' && target.type === 'checkbox') ||
    target.role === 'checkbox'
  )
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
    const horizontal = direction === 'left' || direction === 'right'
    const primaryGap =
      direction === 'left'
        ? Math.max(0, current.left - candidate.right)
        : direction === 'right'
          ? Math.max(0, candidate.left - current.right)
          : direction === 'up'
            ? Math.max(0, current.top - candidate.bottom)
            : Math.max(0, candidate.top - current.bottom)
    const crossGap = horizontal
      ? Math.max(0, candidate.top - current.bottom, current.top - candidate.bottom)
      : Math.max(0, candidate.left - current.right, current.left - candidate.right)
    const score = primaryGap + crossGap * 3 + primary * 0.01
    if (score < bestScore) {
      bestScore = score
      bestIndex = index
    }
  })

  return bestIndex
}

export function moveSpatialFocus(
  active: HTMLElement,
  direction: SpatialDirection,
  excludeContainer?: Element | null
): boolean {
  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>(spatialFocusableSelector)
  ).filter((element) => {
    if (
      element === active ||
      Boolean(excludeContainer?.contains(element)) ||
      element.matches(':disabled, [aria-disabled="true"]') ||
      element.closest('[aria-hidden="true"], [inert]')
    )
      return false
    return (
      element.getClientRects().length > 0 &&
      window.getComputedStyle(element).visibility !== 'hidden'
    )
  })
  const index = findSpatialFocusIndex(
    active.getBoundingClientRect(),
    candidates.map((element) => element.getBoundingClientRect()),
    direction
  )
  if (index < 0) return false
  candidates[index]?.focus()
  return true
}
