import type { FeatureCollection, MultiLineString, Point } from 'geojson'

import {
  splitLineAtAntimeridian,
  type GeographicCoordinate
} from '../data/geography/mapMeasurement.ts'

export type MeasurementLineProperties = { role: 'path' | 'selected' | 'preview' }
export type MeasurementPointProperties = {
  pointIndex: number
  label: string
  selected: boolean
  first: boolean
  snapped: boolean
}

export function createMeasurementLineData(
  points: readonly GeographicCoordinate[],
  cursor: GeographicCoordinate | null,
  closed: boolean,
  selectedIndexes: readonly number[]
): FeatureCollection<MultiLineString, MeasurementLineProperties> {
  const features: FeatureCollection<MultiLineString, MeasurementLineProperties>['features'] = []
  const orderedSelected = [...new Set(selectedIndexes)]
    .filter((index) => index >= 0 && index < points.length)
    .sort((first, second) => first - second)
  const addLine = (
    coordinates: GeographicCoordinate[],
    role: MeasurementLineProperties['role']
  ): void => {
    for (const segment of splitLineAtAntimeridian(coordinates)) {
      features.push({
        type: 'Feature',
        geometry: { type: 'MultiLineString', coordinates: [segment] },
        properties: { role }
      })
    }
  }
  for (let index = 1; index < points.length; index += 1) {
    addLine([points[index - 1], points[index]], 'path')
  }
  if (closed && points.length > 2) {
    addLine([points[points.length - 1], points[0]], 'path')
  } else if (points.length > 0 && cursor) {
    addLine([points[points.length - 1], cursor], 'preview')
  }
  if (orderedSelected.length === 2) {
    addLine([points[orderedSelected[0]], points[orderedSelected[1]]], 'selected')
  } else if (orderedSelected.length >= 3) {
    for (let index = 0; index < orderedSelected.length; index += 1) {
      addLine(
        [
          points[orderedSelected[index]],
          points[orderedSelected[(index + 1) % orderedSelected.length]]
        ],
        'selected'
      )
    }
  }
  return { type: 'FeatureCollection', features }
}

export function createMeasurementPointData(
  points: readonly GeographicCoordinate[],
  selectedIndexes: readonly number[],
  snapActive: boolean
): FeatureCollection<Point, MeasurementPointProperties> {
  const selected = new Set(selectedIndexes)
  return {
    type: 'FeatureCollection',
    features: points.map((coordinate, pointIndex) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: coordinate },
      properties: {
        pointIndex,
        label: String(pointIndex + 1),
        selected: selected.has(pointIndex),
        first: pointIndex === 0,
        snapped: pointIndex === 0 && snapActive
      }
    }))
  }
}
