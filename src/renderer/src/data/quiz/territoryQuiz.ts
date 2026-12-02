import pointOnFeature from '@turf/point-on-feature'
import type { Feature, Geometry, Point } from 'geojson'
import explorationData from './countryExplorationData.json' with { type: 'json' }
import type { AppLanguage } from '../i18n'
import type { QuizRegion } from './countryContinents'
import type { CountryQuizQuestion } from './countryQuiz'

type TerritoryRecord = {
  id: string
  name: string
  alpha2: string | null
  sovereignAlpha2: string
  sourceFeatureId: number
  capital?: string | null
  metrics?: { areaKm2?: number | null }
}

const territories = explorationData.territories as TerritoryRecord[]
// Some Pacific territories fall outside the coarse continental envelopes below.
// Keep these geographic quiz exceptions keyed by stable entity identity.
const territoryRegionOverrides: Record<string, Exclude<QuizRegion, 'world'>> = {
  'territory:pn': 'oceania',
  'territory:polynesie-francaise': 'oceania'
}
/** Geographic quiz regions are based on the territory's own map position. */
export function getTerritoryQuizRegion(
  longitude: number,
  latitude: number
): Exclude<QuizRegion, 'world'> | null {
  if (longitude >= -30 && longitude <= 60 && latitude >= 34 && latitude <= 82) return 'europe'
  if (longitude >= 25 && longitude <= 180 && latitude >= -12 && latitude <= 82) return 'asia'
  if (longitude >= -25 && longitude <= 55 && latitude >= -38 && latitude < 34) return 'africa'
  if (longitude >= -90 && longitude <= -30 && latitude >= -60 && latitude <= 15) {
    return 'south-america'
  }
  if (longitude >= -180 && longitude <= -30 && latitude >= 5 && latitude <= 85) {
    return 'north-america'
  }
  if (longitude >= 110 || longitude <= -150) return 'oceania'
  return null
}

export function getTerritoryQuizRegionFromGeometry(
  geometry: Geometry | null | undefined,
  entityId?: string
): Exclude<QuizRegion, 'world'> | null {
  if (!geometry) return null
  const override = entityId ? territoryRegionOverrides[entityId] : undefined
  if (override) return override
  try {
    const point = pointOnFeature({ type: 'Feature', properties: {}, geometry } as Feature<Geometry>)
    const [longitude, latitude] = (point.geometry as Point).coordinates
    return getTerritoryQuizRegion(longitude, latitude)
  } catch {
    return null
  }
}

export function territoryIsCompatibleWithMapQuiz(
  options: {
    region: QuizRegion
    countryNameClue: boolean
    capitalClue: boolean
    flagClue: boolean
    onlyMapAnswer: boolean
    hasSupplementalContent: boolean
  },
  territory: TerritoryRecord,
  territoryRegion: Exclude<QuizRegion, 'world'> | null
): boolean {
  if (!options.onlyMapAnswer || options.hasSupplementalContent) return false
  if (options.region !== 'world' && territoryRegion !== options.region) return false
  if (!options.countryNameClue && !options.capitalClue && !options.flagClue) return false
  if (options.capitalClue && !territory.capital?.trim()) return false
  // There is no separate, curated territory-flag question bank yet.
  if (options.flagClue) return false
  return true
}

export function createTerritoryMapQuizQuestions(
  language: AppLanguage,
  options: Parameters<typeof territoryIsCompatibleWithMapQuiz>[0],
  mapFeatures: readonly Feature<Geometry>[] = []
): CountryQuizQuestion[] {
  return territories.flatMap((territory) => {
    const mapFeature = mapFeatures.find((feature) => feature.properties?.entityId === territory.id)
    const region = getTerritoryQuizRegionFromGeometry(mapFeature?.geometry, territory.id)
    if (!territoryIsCompatibleWithMapQuiz(options, territory, region)) return []
    const frenchName = territory.name
    const alpha2 = territory.alpha2 ?? territory.id.toUpperCase()
    const displayName = language === 'fr' ? frenchName : territory.name
    return [
      {
        sourceFeatureId: territory.sourceFeatureId,
        alpha2,
        entityId: territory.id,
        isTerritory: true,
        territoryAreaKm2: territory.metrics?.areaKm2 ?? null,
        quizRegion: region ?? undefined,
        countryName: displayName,
        frenchCountryName: frenchName,
        capitalName: territory.capital ?? '',
        acceptedCapitalNames: territory.capital ? [territory.capital] : [],
        capitalChoices: territory.capital ? [territory.capital] : [],
        flagChoices: [],
        supplementalFacts: {},
        supplementalAnswerValues: {},
        supplementalFactKeys: {},
        countryAnswerGroup: [
          {
            alpha2,
            sourceFeatureId: territory.sourceFeatureId,
            entityId: territory.id,
            name: displayName
          }
        ]
      }
    ]
  })
}

export function combineMapQuizQuestionPools<Question>(
  countryQuestions: readonly Question[],
  territoryQuestions: readonly Question[],
  includeTerritories: boolean
): Question[] {
  return includeTerritories ? [...countryQuestions, ...territoryQuestions] : [...countryQuestions]
}

export function quizTargetMatchesEntity(
  target: { entityId?: string | null; sourceFeatureId: string | number },
  clicked: { entityId?: string | null; sourceFeatureId: string | number }
): boolean {
  if (target.entityId || clicked.entityId) {
    return Boolean(target.entityId && clicked.entityId && target.entityId === clicked.entityId)
  }
  return String(target.sourceFeatureId) === String(clicked.sourceFeatureId)
}

export function quizQuestionAcceptsMapEntity(
  question: {
    sourceFeatureId: string | number
    entityId?: string | null
    countryAnswerGroup?: readonly {
      sourceFeatureId: string | number
      entityId?: string | null
    }[]
  },
  clicked: { entityId?: string | null; sourceFeatureId: string | number }
): boolean {
  const targets = question.countryAnswerGroup?.length ? question.countryAnswerGroup : [question]
  return targets.some((target) => quizTargetMatchesEntity(target, clicked))
}
