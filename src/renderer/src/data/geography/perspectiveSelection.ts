import type { Geometry, Position } from 'geojson'

export type PerspectiveSelectionFeature = {
  id: string
  geometry: Geometry
}

export type PerspectiveScreenPoint = { x: number; y: number }

export function getPerspectiveMercatorScale(
  originLatitude: number,
  destinationLatitude: number
): number {
  // Mercator's local scale is sec(latitude), so the map-space ratio is cos(origin)/cos(destination).
  const originScale = Math.cos((originLatitude * Math.PI) / 180)
  const destinationScale = Math.cos((destinationLatitude * Math.PI) / 180)
  return Math.max(0.12, Math.min(8, originScale / destinationScale))
}

export function transformPerspectiveDragPoint(
  point: PerspectiveScreenPoint,
  startPointer: PerspectiveScreenPoint,
  pointer: PerspectiveScreenPoint,
  scale: number
): PerspectiveScreenPoint {
  return {
    x: pointer.x + (point.x - startPointer.x) * scale,
    y: pointer.y + (point.y - startPointer.y) * scale
  }
}

type Ring = Position[]
type PolygonCoordinates = Ring[]

function polygonsOf(geometry: Geometry): PolygonCoordinates[] {
  if (geometry.type === 'Polygon') return [geometry.coordinates]
  if (geometry.type === 'MultiPolygon') return geometry.coordinates
  return []
}

function orientation(a: Position, b: Position, c: Position): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
}

function pointOnSegment(point: Position, start: Position, end: Position): boolean {
  const epsilon = 1e-9
  return (
    Math.abs(orientation(start, end, point)) <= epsilon &&
    point[0] >= Math.min(start[0], end[0]) - epsilon &&
    point[0] <= Math.max(start[0], end[0]) + epsilon &&
    point[1] >= Math.min(start[1], end[1]) - epsilon &&
    point[1] <= Math.max(start[1], end[1]) + epsilon
  )
}

function segmentsIntersect(a: Position, b: Position, c: Position, d: Position): boolean {
  const first = orientation(a, b, c)
  const second = orientation(a, b, d)
  const third = orientation(c, d, a)
  const fourth = orientation(c, d, b)
  const epsilon = 1e-9

  if (
    ((first > epsilon && second < -epsilon) || (first < -epsilon && second > epsilon)) &&
    ((third > epsilon && fourth < -epsilon) || (third < -epsilon && fourth > epsilon))
  ) {
    return true
  }
  return (
    (Math.abs(first) <= epsilon && pointOnSegment(c, a, b)) ||
    (Math.abs(second) <= epsilon && pointOnSegment(d, a, b)) ||
    (Math.abs(third) <= epsilon && pointOnSegment(a, c, d)) ||
    (Math.abs(fourth) <= epsilon && pointOnSegment(b, c, d))
  )
}

function pointInRing(point: Position, ring: Ring): boolean {
  let inside = false
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
    const current = ring[index]
    const prior = ring[previous]
    if (!current || !prior) continue
    if (pointOnSegment(point, prior, current)) return true
    if (
      current[1] > point[1] !== prior[1] > point[1] &&
      point[0] <
        ((prior[0] - current[0]) * (point[1] - current[1])) / (prior[1] - current[1]) + current[0]
    ) {
      inside = !inside
    }
  }
  return inside
}

function pointInPolygon(point: Position, polygon: PolygonCoordinates): boolean {
  const [outer, ...holes] = polygon
  if (!outer || !pointInRing(point, outer)) return false
  return !holes.some((hole) => pointInRing(point, hole))
}

function ringsIntersect(first: Ring, second: Ring, longitudeOffset: number): boolean {
  for (let firstIndex = 1; firstIndex < first.length; firstIndex++) {
    const firstStart = first[firstIndex - 1]
    const firstEnd = first[firstIndex]
    if (!firstStart || !firstEnd) continue
    for (let secondIndex = 1; secondIndex < second.length; secondIndex++) {
      const secondStart = second[secondIndex - 1]
      const secondEnd = second[secondIndex]
      if (!secondStart || !secondEnd) continue
      if (
        segmentsIntersect(
          firstStart,
          firstEnd,
          [secondStart[0] + longitudeOffset, secondStart[1]],
          [secondEnd[0] + longitudeOffset, secondEnd[1]]
        )
      ) {
        return true
      }
    }
  }
  return false
}

function polygonsTouch(first: PolygonCoordinates, second: PolygonCoordinates): boolean {
  for (const longitudeOffset of [-360, 0, 360]) {
    if (
      first.some((firstRing) =>
        second.some((secondRing) => ringsIntersect(firstRing, secondRing, longitudeOffset))
      )
    ) {
      return true
    }
    const firstPoint = first[0]?.[0]
    const secondPoint = second[0]?.[0]
    if (firstPoint && pointInPolygon([firstPoint[0] - longitudeOffset, firstPoint[1]], second)) {
      return true
    }
    if (secondPoint && pointInPolygon([secondPoint[0] + longitudeOffset, secondPoint[1]], first)) {
      return true
    }
  }
  return false
}

export function perspectiveGeometriesTouch(first: Geometry, second: Geometry): boolean {
  const firstPolygons = polygonsOf(first)
  const secondPolygons = polygonsOf(second)
  return firstPolygons.some((firstPolygon) =>
    secondPolygons.some((secondPolygon) => polygonsTouch(firstPolygon, secondPolygon))
  )
}

export function getPerspectiveSelectionGroup<T extends PerspectiveSelectionFeature>(
  selected: T[],
  startingId: string
): T[] {
  const startingFeature = selected.find((feature) => feature.id === startingId)
  if (!startingFeature) return []

  const group = new Set([startingFeature.id])
  let changed = true
  while (changed) {
    changed = false
    for (const candidate of selected) {
      if (group.has(candidate.id)) continue
      if (
        selected.some(
          (member) =>
            group.has(member.id) && perspectiveGeometriesTouch(candidate.geometry, member.geometry)
        )
      ) {
        group.add(candidate.id)
        changed = true
      }
    }
  }
  return selected.filter((feature) => group.has(feature.id))
}

export function togglePerspectiveSelection<T extends PerspectiveSelectionFeature>(
  selected: T[],
  feature: T
): T[] {
  return selected.some((item) => item.id === feature.id)
    ? selected.filter((item) => item.id !== feature.id)
    : [...selected, feature]
}

export function mergePerspectiveSelections<T extends PerspectiveSelectionFeature>(
  primary: T[],
  secondary: T[]
): T[] {
  const byId = new Map(primary.map((feature) => [feature.id, feature]))
  for (const feature of secondary) {
    if (!byId.has(feature.id)) byId.set(feature.id, feature)
  }
  return [...byId.values()]
}

export function selectPerspectiveRectangle<T extends PerspectiveSelectionFeature>(
  current: T[],
  enclosed: T[],
  additive: boolean
): T[] {
  return additive
    ? mergePerspectiveSelections(current, enclosed)
    : mergePerspectiveSelections([], enclosed)
}
