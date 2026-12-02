import { normalizeSourceFeatureId } from './sourceFeatureIds.ts'

export type CountryEntityCatalogEntry = {
  alpha2: string
  sourceFeatureId: string | number
}

export function createCountryEntityIdBySourceFeatureId(
  countries: readonly CountryEntityCatalogEntry[]
): Map<string, string> {
  return new Map(
    countries.map((country) => [
      normalizeSourceFeatureId(country.sourceFeatureId),
      country.alpha2 === 'FR' ? 'country:france' : `country:${country.alpha2.toLowerCase()}`
    ])
  )
}

export function resolveMapEntityId(
  explicitEntityId: string | null | undefined,
  sourceFeatureId: string | number | undefined | null,
  countryEntityIds: ReadonlyMap<string, string>
): string | null {
  if (explicitEntityId) return explicitEntityId
  if (sourceFeatureId === undefined || sourceFeatureId === null) return null
  return countryEntityIds.get(normalizeSourceFeatureId(sourceFeatureId)) ?? null
}
