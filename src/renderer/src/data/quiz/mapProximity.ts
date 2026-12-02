import type { Geometry } from 'geojson'
import { getGeometryInteriorPoint } from '../geography/labels'
import { world10m, world10mMap } from '../world'
import { findMapProximityTargetFeature } from './mapProximityTarget'

const EARTH_RADIUS_KM = 6371.0088
const ZERO_SCORE_RADIUS_KM = 5000
const anchorCache = new WeakMap<Geometry, [number, number] | null>()

export type MapProximityResult = {
  score: number
  distanceKm: number | null
}

function normalizeLongitude(longitude: number): number {
  return ((((longitude + 180) % 360) + 360) % 360) - 180
}

function getInteriorPoint(geometry: Geometry): [number, number] | null {
  if (anchorCache.has(geometry)) return anchorCache.get(geometry) ?? null
  const point = getGeometryInteriorPoint(geometry)
  anchorCache.set(geometry, point)
  return point
}

function getDistanceKm(first: [number, number], second: [number, number]): number {
  const firstLatitude = (first[1] * Math.PI) / 180
  const secondLatitude = (second[1] * Math.PI) / 180
  const latitudeDifference = secondLatitude - firstLatitude
  const longitudeDifference = (normalizeLongitude(second[0] - first[0]) * Math.PI) / 180
  const haversine =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(firstLatitude) * Math.cos(secondLatitude) * Math.sin(longitudeDifference / 2) ** 2
  const boundedHaversine = Math.max(0, Math.min(1, haversine))

  return (
    2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(boundedHaversine), Math.sqrt(1 - boundedHaversine))
  )
}

/**
 * Gives a continuous, concentric proximity estimate around the target
 * country's interior anchor. The score is guidance only and never reaches
 * 100 for a wrong answer.
 */
export function getMapProximityResult(
  sourceFeatureId: string | number,
  longitude: number,
  latitude: number,
  entityId?: string | null
): MapProximityResult {
  const feature = findMapProximityTargetFeature(
    entityId ? world10mMap.features : world10m.features,
    sourceFeatureId,
    entityId
  )
  const geometry = feature?.geometry

  if (
    !geometry ||
    (geometry.type !== 'Polygon' && geometry.type !== 'MultiPolygon') ||
    !Number.isFinite(longitude) ||
    !Number.isFinite(latitude)
  ) {
    return { score: 0, distanceKm: null }
  }

  const countryCenter = getInteriorPoint(geometry)
  if (!countryCenter) return { score: 0, distanceKm: null }

  const distanceKm = getDistanceKm(countryCenter, [normalizeLongitude(longitude), latitude])
  const remainingScore = 100 * (1 - distanceKm / ZERO_SCORE_RADIUS_KM)

  return {
    score: Math.max(0, Math.min(99, Math.round(remainingScore))),
    distanceKm: Math.round(distanceKm)
  }
}

export function getMapProximityScore(
  sourceFeatureId: string | number,
  longitude: number,
  latitude: number
): number {
  return getMapProximityResult(sourceFeatureId, longitude, latitude).score
}
