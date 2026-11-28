export type WrongAnswerTarget = {
  sourceFeatureId: string | number
  entityId: string | null
  id: number
  interactionResetKey: string | number | undefined
}

export const wrongAnswerFillLayerIds = [
  'countries-wrong-answer-110m',
  'countries-wrong-answer-50m',
  'countries-wrong-answer-10m'
] as const

export type WrongAnswerAnimationFrame = {
  opacity: number
  translateX: number
}

export function getWrongAnswerAnimationFrame(elapsed: number): WrongAnswerAnimationFrame {
  const holdDuration = 50
  const totalDuration = 420
  const movementDuration = 150
  const opacity =
    elapsed <= holdDuration
      ? 1
      : Math.max(0, 1 - (elapsed - holdDuration) / (totalDuration - holdDuration))
  const movementElapsed = elapsed - holdDuration
  const movementProgress = Math.min(1, Math.max(0, movementElapsed / movementDuration))
  const segmentProgress = movementProgress * 3
  const segmentIndex = Math.min(2, Math.floor(segmentProgress))
  const segmentFraction = Math.min(1, segmentProgress - segmentIndex)
  const shakePositions = [0, -4, 4, 0]
  const translateX =
    shakePositions[segmentIndex]! +
    (shakePositions[segmentIndex + 1]! - shakePositions[segmentIndex]!) * segmentFraction

  return { opacity, translateX }
}

export function getWrongAnswerFeatureFilter(target: WrongAnswerTarget | null): unknown {
  if (!target) return ['==', ['to-string', ['get', 'sourceId']], '__no_wrong_answer_target__']
  if (target.entityId) return ['==', ['get', 'entityId'], target.entityId]
  return ['==', ['to-string', ['get', 'sourceId']], String(target.sourceFeatureId)]
}
