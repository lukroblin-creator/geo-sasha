import bboxClip from '@turf/bbox-clip'
import pointOnFeature from '@turf/point-on-feature'
import polylabel from 'polylabel'
import type { Feature, FeatureCollection, LineString, Point, Polygon, MultiPolygon } from 'geojson'
import timeZoneData from './timeZones.json' with { type: 'json' }

export type ReferenceLineProperties = {
  id: string
  kind: 'grid' | 'parallel'
  interval?: number
  label?: string
  labelEn?: string
  labelEs?: string
}
export type ReferenceLabelProperties = {
  id: string
  label: string
  labelEn: string
  labelEs: string
  kind: 'coordinate' | 'parallel'
}
export type TimeZoneProperties = { zone: number; utcFormat: string; places?: string }

function createCoordinateGrid(
  interval: number
): FeatureCollection<LineString, ReferenceLineProperties> {
  const longitudeSamples = Math.max(72, Math.ceil(360 / interval))
  const latitudeSamples = Math.max(72, Math.ceil(180 / interval))
  const features: Feature<LineString, ReferenceLineProperties>[] = []

  for (let longitude = -180; longitude < 180; longitude += interval) {
    features.push({
      type: 'Feature',
      properties: { id: `longitude-${longitude}`, kind: 'grid', interval },
      geometry: {
        type: 'LineString',
        coordinates: Array.from({ length: latitudeSamples + 1 }, (_, index) => [
          longitude,
          -90 + (index * 180) / latitudeSamples
        ])
      }
    })
  }
  for (let latitude = -90 + interval; latitude < 90; latitude += interval) {
    features.push({
      type: 'Feature',
      properties: { id: `latitude-${latitude}`, kind: 'grid', interval },
      geometry: {
        type: 'LineString',
        coordinates: Array.from({ length: longitudeSamples + 1 }, (_, index) => [
          -180 + (index * 360) / longitudeSamples,
          latitude
        ])
      }
    })
  }

  return { type: 'FeatureCollection', features }
}

// Replace the coarse graticule with finer local spacing as the player zooms in.
export const coordinateGrid = createCoordinateGrid(15)
export const coordinateGridDetail = createCoordinateGrid(5)
export const coordinateGridFine = createCoordinateGrid(1)
export const completeCoordinateGrid: FeatureCollection<LineString, ReferenceLineProperties> = {
  type: 'FeatureCollection',
  features: [
    ...coordinateGrid.features,
    ...coordinateGridDetail.features,
    ...coordinateGridFine.features
  ]
}

export const coordinateGridLabels: FeatureCollection<Point, ReferenceLabelProperties> = {
  type: 'FeatureCollection',
  features: [
    ...Array.from({ length: 10 }, (_, index) => {
      const longitude = -150 + index * 30
      return {
        type: 'Feature' as const,
        properties: {
          id: `longitude-label-${longitude}`,
          label: `${Math.abs(longitude)}° ${longitude < 0 ? 'O' : 'E'}`,
          labelEn: `${Math.abs(longitude)}° ${longitude < 0 ? 'W' : 'E'}`,
          labelEs: `${Math.abs(longitude)}° ${longitude < 0 ? 'O' : 'E'}`,
          kind: 'coordinate' as const
        },
        geometry: { type: 'Point' as const, coordinates: [longitude, -2] }
      }
    }),
    ...[-60, -30, 30, 60].map((latitude) => ({
      type: 'Feature' as const,
      properties: {
        id: `latitude-label-${latitude}`,
        label: `${Math.abs(latitude)}° ${latitude < 0 ? 'S' : 'N'}`,
        labelEn: `${Math.abs(latitude)}° ${latitude < 0 ? 'S' : 'N'}`,
        labelEs: `${Math.abs(latitude)}° ${latitude < 0 ? 'S' : 'N'}`,
        kind: 'coordinate' as const
      },
      geometry: { type: 'Point' as const, coordinates: [-177, latitude] }
    }))
  ]
}

const namedParallels: Array<{
  latitude: number
  label: string
  labelEn: string
  labelEs: string
}> = [
  {
    latitude: 66.5633,
    label: 'Cercle polaire arctique',
    labelEn: 'Arctic Circle',
    labelEs: 'Círculo polar ártico'
  },
  {
    latitude: 23.4367,
    label: 'Tropique du Cancer',
    labelEn: 'Tropic of Cancer',
    labelEs: 'Trópico de Cáncer'
  },
  { latitude: 0, label: 'Équateur', labelEn: 'Equator', labelEs: 'Ecuador' },
  {
    latitude: -23.4367,
    label: 'Tropique du Capricorne',
    labelEn: 'Tropic of Capricorn',
    labelEs: 'Trópico de Capricornio'
  },
  {
    latitude: -66.5633,
    label: 'Cercle polaire antarctique',
    labelEn: 'Antarctic Circle',
    labelEs: 'Círculo polar antártico'
  }
]

export const referenceParallels: FeatureCollection<LineString, ReferenceLineProperties> = {
  type: 'FeatureCollection',
  features: namedParallels.map(({ latitude, label, labelEn, labelEs }) => ({
    type: 'Feature',
    properties: { id: `parallel-${latitude}`, kind: 'parallel', label, labelEn, labelEs },
    geometry: {
      type: 'LineString',
      coordinates: Array.from({ length: 73 }, (_, index) => [-180 + index * 5, latitude])
    }
  }))
}

type RawTimeZoneProperties = { zone: number; utcFormat: string; places?: string }
const rawTimeZones = timeZoneData as FeatureCollection<
  Polygon | MultiPolygon,
  RawTimeZoneProperties
>

export const timeZoneBoundaries: FeatureCollection<Polygon | MultiPolygon, TimeZoneProperties> = {
  type: 'FeatureCollection',
  features: rawTimeZones.features.map((feature) => ({
    ...feature,
    properties: {
      zone: feature.properties.zone,
      utcFormat: feature.properties.utcFormat,
      places: feature.properties.places
    }
  }))
}

export const timeZoneLabels: FeatureCollection<Point, TimeZoneProperties> = {
  type: 'FeatureCollection',
  // Place one candidate in each separate zone polygon. Symbol collision
  // handling chooses the labels that fit in the viewport at the current zoom.
  features: rawTimeZones.features.flatMap((feature) => {
    const polygons =
      feature.geometry.type === 'Polygon'
        ? [feature.geometry.coordinates]
        : feature.geometry.coordinates
    return polygons.flatMap((coordinates, index) => {
      const polygon: Feature<Polygon, RawTimeZoneProperties> = {
        type: 'Feature',
        properties: feature.properties,
        geometry: { type: 'Polygon', coordinates }
      }
      try {
        const anchor = polylabel(coordinates as [number, number][][], 0.1)
        const point =
          Number.isFinite(anchor[0]) && Number.isFinite(anchor[1])
            ? { geometry: { type: 'Point' as const, coordinates: anchor } }
            : pointOnFeature(polygon)
        return [
          {
            type: 'Feature' as const,
            id: `${feature.properties.zone}-${index}`,
            properties: feature.properties,
            geometry: point.geometry
          }
        ]
      } catch {
        return []
      }
    })
  })
}

const MAX_MERCATOR_LATITUDE = 85.05112878

function toMercatorLatitude(latitude: number): number {
  const clamped = Math.max(-MAX_MERCATOR_LATITUDE, Math.min(MAX_MERCATOR_LATITUDE, latitude))
  const radians = (clamped * Math.PI) / 180
  return (Math.log(Math.tan(Math.PI / 4 + radians / 2)) * 180) / Math.PI
}

function fromMercatorLatitude(latitude: number): number {
  const radians = (latitude * Math.PI) / 180
  return ((2 * Math.atan(Math.exp(radians)) - Math.PI / 2) * 180) / Math.PI
}

function splitViewportAtAntimeridian(
  bounds: [number, number, number, number]
): Array<[number, number, number, number]> {
  const [west, south, east, north] = bounds
  const longitudeSpan = east >= west ? east - west : east + 360 - west
  if (longitudeSpan >= 360) return [[-180, south, 180, north]]

  const normalizedWest = ((((west + 180) % 360) + 360) % 360) - 180
  const normalizedEast = normalizedWest + longitudeSpan
  return normalizedEast <= 180
    ? [[normalizedWest, south, normalizedEast, north]]
    : [
        [normalizedWest, south, 180, north],
        [-180, south, normalizedEast - 360, north]
      ]
}

/** Reanchors UTC labels in the visible fragment of each timezone polygon. */
export function createVisibleTimeZoneLabels(
  bounds: [number, number, number, number]
): FeatureCollection<Point, TimeZoneProperties> {
  const labels: Feature<Point, TimeZoneProperties>[] = []
  const viewports = splitViewportAtAntimeridian(bounds)

  for (const feature of timeZoneBoundaries.features) {
    const polygons =
      feature.geometry.type === 'Polygon'
        ? [feature.geometry.coordinates]
        : feature.geometry.coordinates

    polygons.forEach((coordinates, polygonIndex) => {
      const polygon: Feature<Polygon, TimeZoneProperties> = {
        type: 'Feature',
        properties: feature.properties,
        geometry: { type: 'Polygon', coordinates }
      }

      for (const viewport of viewports) {
        try {
          const clipped = bboxClip(polygon, viewport)
          if (!clipped.geometry) continue
          const clippedPolygons =
            clipped.geometry.type === 'Polygon'
              ? [clipped.geometry.coordinates]
              : clipped.geometry.type === 'MultiPolygon'
                ? clipped.geometry.coordinates
                : []

          for (const clippedCoordinates of clippedPolygons) {
            const projected = clippedCoordinates.map((ring) =>
              ring.map(([longitude, latitude]) => [longitude, toMercatorLatitude(latitude)])
            )
            const [longitude, mercatorLatitude] = polylabel(projected as [number, number][][], 0.1)
            const latitude = fromMercatorLatitude(mercatorLatitude)
            if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) continue
            labels.push({
              type: 'Feature',
              id: `${feature.properties.zone}-${polygonIndex}-${labels.length}`,
              properties: feature.properties,
              geometry: { type: 'Point', coordinates: [longitude, latitude] }
            })
          }
        } catch {
          // A malformed or degenerate zone fragment should not hide other UTC labels.
        }
      }
    })
  }

  return { type: 'FeatureCollection', features: labels }
}
