export type GeographicCoordinate = [longitude: number, latitude: number]

export type DistanceUnit = 'mm' | 'cm' | 'm' | 'km' | 'mi' | 'yd' | 'ft'
export type AreaUnit = 'm2' | 'km2' | 'ha' | 'acre' | 'mi2'
export type MeasurementClickIntent = 'select-point' | 'add-point' | 'close-polygon' | 'ignore'
export type MeasurementScreenPoint = { x: number; y: number }
export type MeasurementScreenRect = { left: number; top: number; right: number; bottom: number }
export type MeasurementSegmentInsertion = {
  insertionIndex: number
  point: MeasurementScreenPoint
  distance: number
}

/** Finds the nearest place on a measured segment where a new point can be inserted. */
export function findMeasurementSegmentInsertion(
  points: readonly MeasurementScreenPoint[],
  target: MeasurementScreenPoint,
  closed = false,
  maximumDistance = 14
): MeasurementSegmentInsertion | null {
  if (points.length < 2) return null
  let nearest: MeasurementSegmentInsertion | null = null
  const segmentCount = closed && points.length > 2 ? points.length : points.length - 1

  for (let segmentIndex = 0; segmentIndex < segmentCount; segmentIndex += 1) {
    const start = points[segmentIndex]
    const end = points[(segmentIndex + 1) % points.length]
    const deltaX = end.x - start.x
    const deltaY = end.y - start.y
    const segmentLengthSquared = deltaX * deltaX + deltaY * deltaY
    const progress =
      segmentLengthSquared === 0
        ? 0
        : Math.max(
            0,
            Math.min(
              1,
              ((target.x - start.x) * deltaX + (target.y - start.y) * deltaY) / segmentLengthSquared
            )
          )
    const point = { x: start.x + deltaX * progress, y: start.y + deltaY * progress }
    const distance = Math.hypot(target.x - point.x, target.y - point.y)
    if (distance <= maximumDistance && (!nearest || distance < nearest.distance)) {
      nearest = { insertionIndex: segmentIndex + 1, point, distance }
    }
  }

  return nearest
}

export function isMeasurementRangeSelectionGesture(
  controlHeld: boolean,
  optionHeld: boolean,
  shortcutHeld = false
): boolean {
  return shortcutHeld || (controlHeld && optionHeld)
}

export const distanceUnits: readonly {
  id: DistanceUnit
  label: string
  meters: number
}[] = [
  { id: 'mm', label: 'mm', meters: 0.001 },
  { id: 'cm', label: 'cm', meters: 0.01 },
  { id: 'm', label: 'm', meters: 1 },
  { id: 'km', label: 'km', meters: 1_000 },
  { id: 'mi', label: 'mi', meters: 1_609.344 },
  { id: 'yd', label: 'yd', meters: 0.9144 },
  { id: 'ft', label: 'ft', meters: 0.3048 }
]

export const areaUnits: readonly {
  id: AreaUnit
  label: string
  squareMeters: number
}[] = [
  { id: 'm2', label: 'm²', squareMeters: 1 },
  { id: 'km2', label: 'km²', squareMeters: 1_000_000 },
  { id: 'ha', label: 'ha', squareMeters: 10_000 },
  { id: 'acre', label: 'ac', squareMeters: 4_046.8564224 },
  { id: 'mi2', label: 'mi²', squareMeters: 2_589_988.110336 }
]

const EARTH_MEAN_RADIUS_METERS = 6_371_008.8
const DEGREES_TO_RADIANS = Math.PI / 180

function wrappedLongitudeDelta(first: number, second: number): number {
  let delta = (second - first) * DEGREES_TO_RADIANS
  if (delta > Math.PI) delta -= 2 * Math.PI
  if (delta < -Math.PI) delta += 2 * Math.PI
  return delta
}

export function geodesicDistanceMeters(
  first: GeographicCoordinate,
  second: GeographicCoordinate
): number {
  const latitude1 = first[1] * DEGREES_TO_RADIANS
  const latitude2 = second[1] * DEGREES_TO_RADIANS
  const latitudeDelta = latitude2 - latitude1
  const longitudeDelta = wrappedLongitudeDelta(first[0], second[0])
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(latitude1) * Math.cos(latitude2) * Math.sin(longitudeDelta / 2) ** 2
  return 2 * EARTH_MEAN_RADIUS_METERS * Math.asin(Math.sqrt(Math.min(1, haversine)))
}

export function pathLengthMeters(points: readonly GeographicCoordinate[], closed = false): number {
  if (points.length < 2) return 0
  let length = 0
  for (let index = 1; index < points.length; index += 1) {
    length += geodesicDistanceMeters(points[index - 1], points[index])
  }
  if (closed && points.length > 2) {
    length += geodesicDistanceMeters(points[points.length - 1], points[0])
  }
  return length
}

export function selectedPathLengthMeters(
  points: readonly GeographicCoordinate[],
  selectedPointIndexes: readonly number[]
): number {
  const selected = [...new Set(selectedPointIndexes)]
    .filter((index) => Number.isInteger(index) && index >= 0 && index < points.length)
    .sort((first, second) => first - second)
  if (selected.length < 2) return 0
  if (selected.length === 2) return geodesicDistanceMeters(points[selected[0]], points[selected[1]])
  let length = 0
  for (let index = 0; index < selected.length; index += 1) {
    length += geodesicDistanceMeters(
      points[selected[index]],
      points[selected[(index + 1) % selected.length]]
    )
  }
  return length
}

export function getMeasurementRangeSelection(
  selectedPointIndexes: readonly number[],
  lastSelectedPointIndex: number | null,
  targetPointIndex: number
): number[] {
  if (lastSelectedPointIndex === null)
    return toggleSelectedMeasurementPoint(selectedPointIndexes, targetPointIndex)
  const start = Math.min(lastSelectedPointIndex, targetPointIndex)
  const end = Math.max(lastSelectedPointIndex, targetPointIndex)
  return [
    ...new Set([
      ...selectedPointIndexes,
      ...Array.from({ length: end - start + 1 }, (_, i) => start + i)
    ])
  ].sort((first, second) => first - second)
}

export function getMeasurementPointIndexesInRect(
  points: readonly MeasurementScreenPoint[],
  rect: MeasurementScreenRect
): number[] {
  return points.flatMap((point, index) =>
    point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom
      ? [index]
      : []
  )
}

export function sphericalPolygonAreaSquareMeters(points: readonly GeographicCoordinate[]): number {
  if (points.length < 3) return 0
  let signedArea = 0
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index]
    const next = points[(index + 1) % points.length]
    const latitude1 = current[1] * DEGREES_TO_RADIANS
    const latitude2 = next[1] * DEGREES_TO_RADIANS
    signedArea +=
      wrappedLongitudeDelta(current[0], next[0]) * (2 + Math.sin(latitude1) + Math.sin(latitude2))
  }
  const sphereArea = 4 * Math.PI * EARTH_MEAN_RADIUS_METERS ** 2
  const area = Math.abs((signedArea * EARTH_MEAN_RADIUS_METERS ** 2) / 2)
  return Math.min(area, sphereArea - area)
}

export function selectedPolygonAreaSquareMeters(
  points: readonly GeographicCoordinate[],
  selectedPointIndexes: readonly number[]
): number {
  const selected = [...new Set(selectedPointIndexes)]
    .filter((index) => Number.isInteger(index) && index >= 0 && index < points.length)
    .sort((first, second) => first - second)
  if (selected.length < 3) return 0
  return sphericalPolygonAreaSquareMeters(selected.map((index) => points[index]))
}

export function convertDistanceFromMeters(meters: number, unit: DistanceUnit): number {
  return meters / (distanceUnits.find((candidate) => candidate.id === unit)?.meters ?? 1)
}

export function convertAreaFromSquareMeters(squareMeters: number, unit: AreaUnit): number {
  return squareMeters / (areaUnits.find((candidate) => candidate.id === unit)?.squareMeters ?? 1)
}

export function toggleSelectedMeasurementPoint(
  selectedPointIndexes: readonly number[],
  pointIndex: number
): number[] {
  const selected = new Set(selectedPointIndexes)
  if (selected.has(pointIndex)) selected.delete(pointIndex)
  else selected.add(pointIndex)
  return [...selected].sort((first, second) => first - second)
}

export function selectMeasurementPoint(
  selectedPointIndexes: readonly number[],
  pointIndex: number,
  addToSelection = false
): number[] {
  return addToSelection
    ? toggleSelectedMeasurementPoint(selectedPointIndexes, pointIndex)
    : [pointIndex]
}

export function getMeasurementClickIntent(
  pointCount: number,
  polygonClosed: boolean,
  optionHeld: boolean,
  snappedToFirstPoint: boolean
): MeasurementClickIntent {
  if (optionHeld) return 'select-point'
  if (polygonClosed) return 'ignore'
  if (pointCount >= 3 && snappedToFirstPoint) return 'close-polygon'
  return 'add-point'
}

export function appendMeasurementPoint(
  points: readonly GeographicCoordinate[],
  point: GeographicCoordinate
): GeographicCoordinate[] {
  return [...points, point]
}

export function splitLineAtAntimeridian(
  points: readonly GeographicCoordinate[]
): GeographicCoordinate[][] {
  if (points.length < 2) return []
  const segments: GeographicCoordinate[][] = []
  let current: GeographicCoordinate[] = [points[0]]
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]
    const next = points[index]
    const rawDelta = next[0] - previous[0]
    if (Math.abs(rawDelta) <= 180) {
      current.push(next)
      continue
    }
    const adjustedNextLongitude = next[0] + (rawDelta > 180 ? -360 : 360)
    const seamLongitude = adjustedNextLongitude > previous[0] ? 180 : -180
    const adjustedDelta = adjustedNextLongitude - previous[0]
    const fraction = (seamLongitude - previous[0]) / adjustedDelta
    const seamLatitude = previous[1] + (next[1] - previous[1]) * fraction
    current.push([seamLongitude, seamLatitude])
    if (current.length > 1) segments.push(current)
    current = [[-seamLongitude, seamLatitude], next]
  }
  if (current.length > 1) segments.push(current)
  return segments
}
