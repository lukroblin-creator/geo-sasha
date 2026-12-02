export type MapProximityTargetFeature = {
  properties?: Record<string, unknown> | null
}

function normalizeSourceFeatureId(sourceFeatureId: string | number): string {
  const value = String(sourceFeatureId)
  return /^-?\d+$/.test(value) ? String(Number(value)) : value
}

export function findMapProximityTargetFeature<T extends MapProximityTargetFeature>(
  features: readonly T[],
  sourceFeatureId: string | number,
  entityId?: string | null
): T | undefined {
  if (entityId) {
    return features.find((feature) => feature.properties?.entityId === entityId)
  }
  const sourceKey = normalizeSourceFeatureId(sourceFeatureId)
  return features.find((feature) => {
    const candidateId = feature.properties?.sourceId
    return (
      (typeof candidateId === 'string' || typeof candidateId === 'number') &&
      normalizeSourceFeatureId(candidateId) === sourceKey
    )
  })
}
