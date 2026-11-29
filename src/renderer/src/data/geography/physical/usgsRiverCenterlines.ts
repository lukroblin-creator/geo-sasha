import type { Feature, FeatureCollection, LineString, MultiLineString } from 'geojson'

import sourceData from './usgsRiverCenterlines.json' with { type: 'json' }

export type RiverLineProperties = {
  name: string
  nameEn: string
  nameEs: string
  rank: number
  sourceName?: string
  system?: string | null
  alternateName?: string | null
  scaleRank?: number
  riverNumber?: number
  lengthKm?: number
  mapLabelMatched?: boolean
}

export type RiverLineGeometry = LineString | MultiLineString
export type RiverLineFeature = Feature<RiverLineGeometry, RiverLineProperties>
export type RiverLineCollection = FeatureCollection<RiverLineGeometry, RiverLineProperties>

export const usgsRiverCenterlines = sourceData as RiverLineCollection & {
  metadata: {
    matchedMapLabelCount: number
    recordCount: number
    license: string
  }
}

function normalizeRiverName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function getIndexableNames(properties: RiverLineProperties): string[] {
  return [
    properties.name,
    properties.nameEn,
    properties.nameEs,
    properties.sourceName ?? ''
  ].filter(Boolean)
}

const recordsByName = new Map<string, Set<RiverLineFeature>>()
for (const feature of usgsRiverCenterlines.features) {
  for (const name of getIndexableNames(feature.properties)) {
    const key = normalizeRiverName(name)
    if (!key) continue
    const records = recordsByName.get(key) ?? new Set<RiverLineFeature>()
    records.add(feature)
    recordsByName.set(key, records)
  }
}

const unambiguousRecordsByName = new Map(
  [...recordsByName].flatMap(([name, records]) =>
    records.size === 1 ? [[name, records.values().next().value as RiverLineFeature] as const] : []
  )
)

export function getUsgsRiverFeature(name: string): RiverLineFeature | null {
  return unambiguousRecordsByName.get(normalizeRiverName(name)) ?? null
}

export function isUsgsRiverName(name: string): boolean {
  return unambiguousRecordsByName.has(normalizeRiverName(name))
}

export function prepareRiverLineData(
  baseData: RiverLineCollection,
  useUsgsCenterlines: boolean,
  maximumFeatures: number
): RiverLineCollection {
  const baseFeatures = useUsgsCenterlines
    ? baseData.features.filter(
        (feature) => !getIndexableNames(feature.properties).some(isUsgsRiverName)
      )
    : baseData.features
  const features = useUsgsCenterlines
    ? [...baseFeatures, ...usgsRiverCenterlines.features]
    : [...baseFeatures]

  features.sort((first, second) => first.properties.rank - second.properties.rank)
  return { ...baseData, features: features.slice(0, Math.max(0, maximumFeatures)) }
}
