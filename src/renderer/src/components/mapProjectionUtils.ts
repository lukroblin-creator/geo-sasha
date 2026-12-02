import type { Map as MapLibreMap } from 'maplibre-gl'

export const GLOBE_TRANSITION_START_ZOOM = 3.5
export const GLOBE_TRANSITION_END_ZOOM = 2.5
export const WORLD_BASE_ZOOM = 0.87

export function getCountryFillResolutionOpacity(
  resolution: '110m' | '50m' | '10m',
  zoom: number
): number {
  if (resolution === '110m') return Math.max(0, Math.min(1, (3 - zoom) / 0.02))
  if (resolution === '50m') {
    if (zoom < 3) return Math.max(0, Math.min(1, (zoom - 2.98) / 0.02))
    if (zoom < 4.98) return 1
    return Math.max(0, Math.min(1, (5 - zoom) / 0.02))
  }
  return Math.max(0, Math.min(1, (zoom - 4.98) / 0.02))
}

export function getGlobeTransitionProgress(
  zoom: number,
  transitionStartZoom: number,
  transitionEndZoom: number
): number {
  return Math.max(
    0,
    Math.min(1, (transitionStartZoom - zoom) / (transitionStartZoom - transitionEndZoom))
  )
}

export function getGlobeVisibilityThreshold(
  zoom: number,
  transitionStartZoom: number,
  transitionEndZoom: number
): number {
  // The flat map shows both sides; a completed globe shows its front hemisphere.
  return -1 + getGlobeTransitionProgress(zoom, transitionStartZoom, transitionEndZoom)
}

export function getGlobeLabelVisibilityThreshold(
  zoom: number,
  transitionStartZoom: number,
  transitionEndZoom: number
): number {
  // Keep flat symbol labels away from the globe limb, where glyphs can spill
  // outside the silhouette even though the geographic anchor is visible.
  return -1 + getGlobeTransitionProgress(zoom, transitionStartZoom, transitionEndZoom) * 1.35
}

/** Filters coordinates to the globe hemisphere currently visible on screen. */
export function isGlobeCoordinateVisible(
  map: MapLibreMap,
  coordinates: [number, number],
  zoom: number,
  transitionStartZoom: number,
  transitionEndZoom: number,
  edgeInset = 0
): boolean {
  const center = map.getCenter()
  const latitude = (coordinates[1] * Math.PI) / 180
  const centerLatitude = (center.lat * Math.PI) / 180
  const longitudeDifference = ((coordinates[0] - center.lng) * Math.PI) / 180
  const visibleHemisphereDot =
    Math.sin(centerLatitude) * Math.sin(latitude) +
    Math.cos(centerLatitude) * Math.cos(latitude) * Math.cos(longitudeDifference)

  if (
    visibleHemisphereDot < getGlobeVisibilityThreshold(zoom, transitionStartZoom, transitionEndZoom)
  )
    return false

  const point = map.project(coordinates)
  const canvas = map.getCanvas()
  return (
    point.x >= -edgeInset &&
    point.x <= canvas.clientWidth + edgeInset &&
    point.y >= -edgeInset &&
    point.y <= canvas.clientHeight + edgeInset
  )
}

/** Filters symbol anchors away from the globe limb, where flat glyphs can spill beyond its edge. */
export function isGlobeLabelVisible(
  map: MapLibreMap,
  coordinates: [number, number],
  zoom: number,
  transitionStartZoom: number,
  transitionEndZoom: number
): boolean {
  const center = map.getCenter()
  const latitude = (coordinates[1] * Math.PI) / 180
  const centerLatitude = (center.lat * Math.PI) / 180
  const longitudeDifference = ((coordinates[0] - center.lng) * Math.PI) / 180
  const visibleHemisphereDot =
    Math.sin(centerLatitude) * Math.sin(latitude) +
    Math.cos(centerLatitude) * Math.cos(latitude) * Math.cos(longitudeDifference)
  return (
    visibleHemisphereDot >=
      getGlobeLabelVisibilityThreshold(zoom, transitionStartZoom, transitionEndZoom) &&
    isGlobeCoordinateVisible(map, coordinates, zoom, transitionStartZoom, transitionEndZoom)
  )
}
