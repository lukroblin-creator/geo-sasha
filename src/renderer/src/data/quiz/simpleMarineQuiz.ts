import marineLabelData from '../geography/marineLabels.json' with { type: 'json' }
import ihoSeaAreaData from '../geography/ihoSeaAreas.json' with { type: 'json' }
import type { FeatureCollection, Geometry, Position } from 'geojson'
import { getQuizRegionFocusBounds, type QuizRegion } from './countryContinents.ts'
import { prepareMarineRegions, type MarineAreaProperties } from '../geography/marineRegions.ts'
import type { SimpleQuizDifficulty } from './simpleQuiz.ts'

type AppLanguage = 'fr' | 'en' | 'es'

type MarineSourceEntry = {
  name: string
  nameFr: string
  nameEs: string
  kind: string
  minZoom: number
  geometry: Geometry
}

export type SimpleMarineQuizQuestion = {
  id: string
  name: string
  kind: string
  areaKm2: number
  geometry: Geometry
}

const ihoGeometryByMapName = new globalThis.Map(
  (
    ihoSeaAreaData as {
      features: { geometry: Geometry; properties: { name: string } }[]
    }
  ).features.map((feature) => [feature.properties.name, feature.geometry])
)
const allMarineRegions = prepareMarineRegions(
  marineLabelData as MarineSourceEntry[],
  ihoGeometryByMapName
)

function normalizeLongitude(longitude: number, reference: number): number {
  let normalized = longitude
  while (normalized - reference > 180) normalized -= 360
  while (normalized - reference < -180) normalized += 360
  return normalized
}

function ringContainsPoint(ring: Position[], longitude: number, latitude: number): boolean {
  let inside = false
  const referenceLongitude = ring[0]?.[0] ?? longitude
  const pointLongitude = normalizeLongitude(longitude, referenceLongitude)
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
    const current = ring[index]
    const prior = ring[previous]
    if (!current || !prior) continue
    const currentLongitude = normalizeLongitude(current[0], referenceLongitude)
    const previousLongitude = normalizeLongitude(prior[0], referenceLongitude)
    const currentLatitude = current[1]
    const previousLatitude = prior[1]
    const crosses =
      currentLatitude > latitude !== previousLatitude > latitude &&
      pointLongitude <
        ((previousLongitude - currentLongitude) * (latitude - currentLatitude)) /
          (previousLatitude - currentLatitude || Number.EPSILON) +
          currentLongitude
    if (crosses) inside = !inside
  }
  return inside
}

function polygonContainsPoint(rings: Position[][], longitude: number, latitude: number): boolean {
  return Boolean(
    rings[0] &&
    ringContainsPoint(rings[0], longitude, latitude) &&
    !rings.slice(1).some((ring) => ringContainsPoint(ring, longitude, latitude))
  )
}

export function marineGeometryContainsPoint(
  geometry: Geometry,
  longitude: number,
  latitude: number
): boolean {
  if (geometry.type === 'Polygon')
    return polygonContainsPoint(geometry.coordinates, longitude, latitude)
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.some((polygon) =>
      polygonContainsPoint(polygon, longitude, latitude)
    )
  }
  return false
}

export function findSimpleMarineQuizRegion(
  regions: FeatureCollection<Geometry, MarineAreaProperties>,
  longitude: number,
  latitude: number
): string | null {
  const matches = regions.features.filter((region) =>
    marineGeometryContainsPoint(region.geometry, longitude, latitude)
  )
  if (!matches.length) return null
  return (
    matches
      .map((region) => ({
        id: region.properties.marineId ?? '',
        area: measureMarineAreaKm2(region.geometry)
      }))
      .sort((first, second) => first.area - second.area)[0]?.id ?? null
  )
}

function ringAreaSquareKilometers(ring: Position[]): number {
  const earthRadiusKm = 6371.0088
  let sum = 0
  for (let index = 1; index < ring.length; index += 1) {
    const previous = ring[index - 1]
    const current = ring[index]
    if (!previous || !current) continue
    let longitudeDelta = ((current[0] - previous[0]) * Math.PI) / 180
    if (longitudeDelta > Math.PI) longitudeDelta -= Math.PI * 2
    if (longitudeDelta < -Math.PI) longitudeDelta += Math.PI * 2
    sum +=
      longitudeDelta *
      (2 + Math.sin((previous[1] * Math.PI) / 180) + Math.sin((current[1] * Math.PI) / 180))
  }
  return Math.abs((sum * earthRadiusKm * earthRadiusKm) / 2)
}

export function measureMarineAreaKm2(geometry: Geometry): number {
  const polygons =
    geometry.type === 'Polygon'
      ? [geometry.coordinates]
      : geometry.type === 'MultiPolygon'
        ? geometry.coordinates
        : []
  return polygons.reduce(
    (total, rings) =>
      total +
      rings.reduce(
        (area, ring, index) => area + (index === 0 ? 1 : -1) * ringAreaSquareKilometers(ring),
        0
      ),
    0
  )
}

function geometryIntersectsBounds(
  geometry: Geometry,
  bounds: [[number, number], [number, number]]
): boolean {
  const [southWest, northEast] = bounds
  const centerLongitude = (southWest[0] + northEast[0]) / 2
  const polygons =
    geometry.type === 'Polygon'
      ? [geometry.coordinates]
      : geometry.type === 'MultiPolygon'
        ? geometry.coordinates
        : []
  return polygons.some((polygon) =>
    polygon.some((ring) =>
      ring.some(([longitude, latitude]) => {
        const adjustedLongitude = normalizeLongitude(longitude, centerLongitude)
        return (
          adjustedLongitude >= southWest[0] &&
          adjustedLongitude <= northEast[0] &&
          latitude >= southWest[1] &&
          latitude <= northEast[1]
        )
      })
    )
  )
}

export function createSimpleMarineQuizQuestions(
  region: QuizRegion,
  difficulty: SimpleQuizDifficulty,
  language: AppLanguage
): SimpleMarineQuizQuestion[] {
  const bounds = getQuizRegionFocusBounds(region)
  const areaFractions: Record<SimpleQuizDifficulty, number> = {
    easy: 0.2,
    medium: 0.5,
    expert: 1
  }
  const questions = allMarineRegions.features
    .filter((feature) => feature.properties.kind === 'ocean' || feature.properties.kind === 'sea')
    .filter((feature) => !bounds || geometryIntersectsBounds(feature.geometry, bounds))
    .map((feature) => ({
      id: feature.properties.marineId ?? '',
      name:
        language === 'fr'
          ? feature.properties.nameFr
          : language === 'es'
            ? feature.properties.nameEs
            : feature.properties.name,
      kind: feature.properties.kind ?? 'sea',
      areaKm2: measureMarineAreaKm2(feature.geometry),
      geometry: feature.geometry
    }))
    .filter((question) => question.id && question.name)
    .sort(
      (first, second) => second.areaKm2 - first.areaKm2 || first.name.localeCompare(second.name)
    )

  return questions.slice(0, Math.max(1, Math.ceil(questions.length * areaFractions[difficulty])))
}

export function getSimpleMarineRegions(): FeatureCollection<Geometry, MarineAreaProperties> {
  return allMarineRegions as FeatureCollection<Geometry, MarineAreaProperties>
}
