import type { Position } from 'geojson'
import type { Map as MapLibreMap } from 'maplibre-gl'

import riverData from '../data/geography/physical/rivers.json' with { type: 'json' }

type RiverLineRecord = {
  properties: { name?: string; nameEn?: string; nameEs?: string }
  geometry:
    | { type: 'LineString'; coordinates: Position[] }
    | { type: 'MultiLineString'; coordinates: Position[][] }
}

function normalizePhysicalName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .trim()
}

const riverCoordinatesByName = (() => {
  const byName = new globalThis.Map<string, Position[][]>()
  for (const feature of riverData.features as unknown as RiverLineRecord[]) {
    const paths =
      feature.geometry.type === 'LineString'
        ? [feature.geometry.coordinates]
        : feature.geometry.coordinates
    for (const rawName of [
      feature.properties.name,
      feature.properties.nameEn,
      feature.properties.nameEs
    ]) {
      if (!rawName) continue
      const key = normalizePhysicalName(rawName)
      const current = byName.get(key) ?? []
      current.push(...paths)
      byName.set(key, current)
    }
  }
  return byName
})()

export function getRiverLabelCoordinate(
  map: MapLibreMap,
  name: string,
  fallback: [number, number]
): [number, number] {
  const canvas = map.getCanvas()
  const original = map.project(fallback)
  const margin = 56
  if (
    original.x >= margin &&
    original.x <= canvas.clientWidth - margin &&
    original.y >= margin &&
    original.y <= canvas.clientHeight - margin
  )
    return fallback

  const paths = riverCoordinatesByName.get(normalizePhysicalName(name)) ?? []
  const targetX = Math.max(margin, Math.min(canvas.clientWidth - margin, original.x))
  const targetY = Math.max(margin, Math.min(canvas.clientHeight - margin, original.y))
  let nearest: { coordinate: [number, number]; distance: number } | null = null
  for (const path of paths) {
    const stride = Math.max(1, Math.floor(path.length / 180))
    for (let index = 0; index < path.length; index += stride) {
      const coordinate = path[index]
      const point = map.project([coordinate[0], coordinate[1]])
      if (
        point.x < margin ||
        point.x > canvas.clientWidth - margin ||
        point.y < margin ||
        point.y > canvas.clientHeight - margin
      )
        continue
      const distance = Math.hypot(point.x - targetX, point.y - targetY)
      if (!nearest || distance < nearest.distance) {
        nearest = { coordinate: [coordinate[0], coordinate[1]], distance }
      }
    }
  }
  return nearest?.coordinate ?? fallback
}
