import { useState, useRef, useEffect, useMemo, useCallback, useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { CSSProperties, JSX, ReactNode } from 'react'
import Map, { Source, Layer, Marker } from 'react-map-gl/maplibre'
import { LngLat, Point as MapLibrePoint } from 'maplibre-gl'

import type { MapLayerMouseEvent, MapRef } from 'react-map-gl/maplibre'

import type {
  Map as MapLibreMap,
  MapMouseEvent,
  CircleLayerSpecification,
  FillLayerSpecification,
  FilterSpecification,
  LineLayerSpecification,
  SymbolLayerSpecification
} from 'maplibre-gl'

import type {
  FeatureCollection,
  Geometry,
  LineString,
  MultiLineString,
  Point,
  Polygon,
  Position
} from 'geojson'

import { world10mMap, world10m } from '../data/world'
import countryCatalog from '../data/quiz/countryCatalog.json'
import countryCapitals from '../data/quiz/countryCapitals.json'
import { getAcceptedCapitalNames, getLocalizedCapitalName } from '../data/quiz/capitalNames'
import { additionalMapFlagRegions } from '../data/quiz/additionalMapFlagRegions'
import { getFlagImageSource } from '../data/quiz/flagAssets'
import {
  getContinentIdForCountry,
  getQuizRegionFocusBounds,
  type QuizRegion
} from '../data/quiz/countryContinents'
import type {
  MapLayerOpacityValues,
  MapLayerStackId,
  MapOpacityMask,
  MapOpacityMaskDraft,
  ManagedMapLayerId
} from '../data/geography/mapLayerManager'
import type { MarineLabelProperties } from '../data/geography/marineLabelAnchors'
import { createMarineBoundaryAtProgress } from '../data/geography/marineBoundaryAnimation'
import {
  getMarineWaterFacts,
  getRiverWaterFacts
} from '../data/geography/physical/waterFeatureFacts'
import { findSimpleMarineQuizRegion, getSimpleMarineRegions } from '../data/quiz/simpleMarineQuiz'
import {
  appendMeasurementPoint,
  findMeasurementSegmentInsertion,
  getMeasurementClickIntent,
  getMeasurementPointIndexesInRect,
  getMeasurementRangeSelection,
  isMeasurementRangeSelectionGesture,
  pathLengthMeters,
  selectMeasurementPoint,
  selectedPolygonAreaSquareMeters,
  selectedPathLengthMeters,
  sphericalPolygonAreaSquareMeters,
  type AreaUnit,
  type DistanceUnit,
  type GeographicCoordinate
} from '../data/geography/mapMeasurement'
import { defaultMapLayerOpacities, defaultMapLayerOrder } from '../data/geography/mapLayerManager'
import type { MapProximityResult } from '../data/quiz/mapProximity'
import { isPrimaryMapClick } from '../data/mapClickGesture'
import { MapFlagOverlay } from './MapFlagOverlay'
import { MapMagnifier } from './MapMagnifier'
import { MapMeasurementPanel } from './MapMeasurementPanel'
import { MapCoordinateEdgeMarkers } from './MapCoordinateEdgeMarkers'
import {
  MarineWaterDetails,
  RiverWaterDetails,
  WaterFeatureDetailDialog
} from './WaterFeatureDetails'
import type { WaterFeatureDetailTarget } from './WaterFeatureDetails'
import { createMeasurementLineData, createMeasurementPointData } from './worldMapMeasurementData'
import { getRiverLabelCoordinate } from './worldMapRiverLabels'
import {
  prepareRiverLineData,
  type RiverLineCollection
} from '../data/geography/physical/usgsRiverCenterlines'
import { MapResourceOverlay } from './MapResourceOverlay'
import { WorldMapCameraControls } from './WorldMapCameraControls'
import { getRestoredCameraViewState, type CameraViewRequest } from './worldMapCameraView'
import { useWorldMapCameraWheel } from './useWorldMapCameraWheel'
import { useWorldMapCameraCommands } from './useWorldMapCameraCommands'
import {
  getWrongAnswerFeatureFilter,
  wrongAnswerFillLayerIds,
  type WrongAnswerTarget
} from './worldMapQuizInteractions'
import { useWorldMapWrongAnswerFeedback } from './useWorldMapWrongAnswerFeedback'
import { getResourceIndustryFactsForMapFeature } from '../data/geography/resources'
import {
  formatShortcutBinding,
  useHeldKeyboardShortcut,
  useKeyboardShortcut,
  useKeyboardShortcuts
} from '../data/keyboardShortcuts'
import { getExplorationDetails } from '../data/geography/exploration'
import {
  coordinateGridLabels,
  completeCoordinateGrid,
  createVisibleTimeZoneLabels,
  referenceParallels,
  timeZoneBoundaries,
  timeZoneLabels
} from '../data/geography/mapReferenceLayers'
import {
  getPerspectiveMercatorScale,
  getPerspectiveSelectionGroup,
  mergePerspectiveSelections,
  selectPerspectiveRectangle,
  transformPerspectiveDragPoint,
  togglePerspectiveSelection
} from '../data/geography/perspectiveSelection'
import { fullMapLayerDensities, type MapLayerDensities } from '../data/geography/mapLayerDensity'
import earthDayTexture from '../assets/map-layers/earth-day-mercator.jpg'
import earthNightTexture from '../assets/map-layers/earth-night-mercator.jpg'
import earthCloudTexture from '../assets/map-layers/earth-clouds-mercator.jpg'
import earthTopographyTexture from '../assets/map-layers/earth-topography-mercator.jpg'
import {
  GLOBE_TRANSITION_END_ZOOM,
  GLOBE_TRANSITION_START_ZOOM,
  WORLD_BASE_ZOOM,
  isGlobeCoordinateVisible,
  isGlobeLabelVisible
} from './mapProjectionUtils'
import { useLanguage, type AppLanguage } from '../data/i18n'
import { useSkin } from '../data/skin'
import {
  countryFillLayerIds,
  getGeometryBounds,
  getCountryFeatureAtPoint,
  isCountryFillFeature,
  isQuizSelectableCountryFeature,
  lowZoomMissingCountryMarkers,
  mediumZoomMissingCountryMarkers,
  normalizeSourceFeatureId,
  smallCountryHighlightFeatureIds,
  smallCountryHighlightMarkers,
  type InteractiveCountryFeature,
  world110mFlagMap,
  world50mFlagMap,
  world10mFlagMap
} from './worldMapCountrySelection'
import { useWorldMapCountrySelection } from './useWorldMapCountrySelection'
import {
  cameraAxisQuaternion,
  cameraMapOrientation,
  mapOrientationQuaternion,
  multiplyCameraOrientations,
  normalizeCameraAngle,
  normalizeCameraLatitude,
  type CameraRotation,
  type SavedCameraView
} from './worldMapCamera'
import {
  applyOpacityMasksToTerritories,
  createMaskedTextureUrl,
  getOpacityMaskFeatureCollection,
  getOpacityMaskGeometryBounds,
  getOpacityMaskHandlePatch,
  getOpacityMaskHandles,
  getOpacityMaskTarget,
  isPositionInsideMaskBounds,
  isPositionInsideMaskGeometry,
  MAX_MASKED_TEXTURE_DIMENSION,
  PREVIEW_MASKED_TEXTURE_DIMENSION,
  type MapTextureAssetKey,
  type RasterOpacityMask
} from './worldMapOpacityMasks'
import { globeEarthTextureCoordinates } from './worldMapPolarTexture'
import { useWorldMapGlobeTexture } from './useWorldMapGlobeTexture'
import {
  adjustMapMagnifierZoom,
  getMapMagnifierScrollPreference,
  getMapMagnifierWheelAxis,
  getMapMagnifierZoom,
  MAP_MAGNIFIER_BASE_SIZE,
  MAP_MAGNIFIER_SLOWDOWN,
  scaleMapMagnifierSize,
  type MapMagnifierPoint,
  type MapMagnifierSize
} from './mapMagnifierUtils'

import {
  getEntityDisplayName,
  getEntityById,
  getRelatedEntityIds
} from '../data/geography/registry'
import { geographicEntities } from '../data/geography/entities'
import riverData from '../data/geography/physical/rivers.json'
import riverLabelData from '../data/geography/physical/riverLabels.json'
import mountainPeakData from '../data/geography/physical/mountainPeaks.json'
import {
  mountainRanges,
  mountainRangeHighPoints,
  type MountainRangeRecord
} from '../data/geography/physical/mountainRanges'

import 'maplibre-gl/dist/maplibre-gl.css'

type WorldMapProps = {
  showBorders: boolean
  showTerritories?: boolean
  showLabels: boolean
  showTimeZones?: boolean
  showTimeZoneLabels?: boolean
  showCoordinates?: boolean
  showCoordinateMarkers?: boolean
  showReferenceParallels?: boolean
  quizCountriesOnly?: boolean
  quizSelectableEntityIds?: string[]
  quizTargetEntityIds?: string[]
  physicalQuizActive?: boolean
  physicalQuizTargetId?: string | null
  onPhysicalQuizClick?: (featureId: string) => void
  showMarineLabels?: boolean
  showMarineBorders?: boolean
  measurementToolAvailable?: boolean
  globeMode?: boolean
  onToggleGlobeMode: () => void
  allowCameraOrbit?: boolean
  showFlagTerritories?: boolean
  showResources?: boolean
  showRivers?: boolean
  showMountains?: boolean
  showSummits?: boolean
  layerDensities?: Partial<MapLayerDensities>
  selectedAlpha2s?: string[]
  territorySelectionMode?: boolean
  drawingStrokes?: [number, number][][]
  drawingTool?: 'draw' | 'erase' | 'pan' | null
  onDrawingStrokesChange?: (strokes: [number, number][][]) => void
  realLayer?: 'day' | 'night' | 'clouds' | null
  showTopography?: boolean
  layerOrder?: MapLayerStackId[]
  layerOpacities?: Partial<MapLayerOpacityValues>
  opacityMasks?: MapOpacityMask[]
  editingOpacityMaskId?: string | null
  onOpacityMaskGeometryChange?: (id: string, patch: Partial<MapOpacityMask>) => void
  initialComparisonAlpha2s?: string[]
  onComparisonSelectionChange?: (alpha2s: string[]) => void
  opacityMaskPlacement?: boolean
  opacityMaskPlacementKind?: MapOpacityMask['kind'] | null
  opacityMaskPlacementDraft?: MapOpacityMaskDraft | null
  onOpacityMaskPlace?: (
    position: [number, number],
    sourceFeatureId?: string | number,
    multiSelection?: boolean
  ) => void
  onOpacityMaskSelectionConfirm?: () => void
  showSelectionFeedback?: boolean
  quizEliminatedFeatureIds?: number[]
  quizChoiceFeatureIds?: Array<string | number>
  marineQuizActive?: boolean
  onMarineQuizClick?: (marineId: string | null) => void
  quizEliminatedMarineIds?: string[]
  quizChoiceMarineIds?: string[]
  showWrongAnswerFeedback?: boolean
  concealMapSelectionName?: boolean
  quizTargetFeatureId?: string | number | null
  quizTargetFeatureIds?: Array<string | number>
  quizBaseRegion?: QuizRegion | null
  quizTargetMaxZoom?: number
  quizTargetViewKey?: string
  quizRevealCard?: ReactNode
  showQuizRevealCard?: boolean
  focusEntityRequest?: { entityId: string; sequence: number } | null
  cameraViewRequest?: CameraViewRequest | null
  onCameraViewChange?: (view: {
    longitude: number
    latitude: number
    zoom: number
    bearing: number
    pitch: number
    roll: number
    orbitMode: boolean
    freeMode: boolean
  }) => void
  interactionResetKey?: string | number
  onCompareCountries?: (alpha2s: string[]) => void
  perspectiveComparisonPortal?: HTMLElement | null
  countryAccuracyByAlpha2?: Record<
    string,
    {
      answered: number
      correct: number
      pointsEarned?: number
      pointsPossible?: number
    }
  >
  onCountryDeselected?: () => void
  onMapClick?: (
    position: [number, number],
    sourceFeatureId?: string | number,
    entityId?: string | null
  ) => MapProximityResult | null
  mapProximityAttempts?: number
  onCountrySelected?: (
    sourceFeatureId: string | number,
    name: string,
    entityId: string | null
  ) => void | boolean
}

const mapStyle = {
  version: 8 as const,
  sources: {},
  layers: [
    {
      id: 'background',
      type: 'background' as const,
      paint: {
        'background-color': '#101820'
      }
    }
  ]
}

const earthTextureCoordinates: [
  [number, number],
  [number, number],
  [number, number],
  [number, number]
] = [
  [-180, 85.0511287798066],
  [180, 85.0511287798066],
  [180, -85.0511287798066],
  [-180, -85.0511287798066]
]
const transparentMapLayerImage =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jUw8AAAAASUVORK5CYII='
const worldMapBaseZoom = 1.5

type LabelProperties = {
  name: string
  sourceName: string
  entityId: string | null
  resolution: string
  priority: number
  sourceFeatureId?: string | number | null
}

type WorkerResponse = {
  type: 'ready' | 'labels'
  requestId?: number
  labels?: FeatureCollection<Point, LabelProperties>
  marineLabels?: FeatureCollection<Point, MarineLabelProperties>
}

type MarineBoundaryProperties = { marineId: string }
type MarineOutlineProperties = MarineBoundaryProperties & { minZoom: number }
const marineRegions = getSimpleMarineRegions()
const marineGeometryById = new globalThis.Map(
  marineRegions.features.map((area) => [area.properties.marineId ?? '', area.geometry])
)
const marineRegionById = new globalThis.Map(
  marineRegions.features.map((area) => [area.properties.marineId ?? '', area])
)
const marineBoundaryLayerData: FeatureCollection<MultiLineString, MarineOutlineProperties> = {
  type: 'FeatureCollection',
  features: marineRegions.features.flatMap((area) => {
    const geometry = area.geometry
    const lines =
      geometry.type === 'Polygon'
        ? geometry.coordinates
        : geometry.type === 'MultiPolygon'
          ? geometry.coordinates.flat()
          : null
    if (!lines) return []
    return [
      {
        type: 'Feature' as const,
        geometry: { type: 'MultiLineString' as const, coordinates: lines as Position[][] },
        properties: {
          marineId: area.properties.marineId ?? '',
          minZoom: area.properties.minZoom
        }
      }
    ]
  })
}

type ActiveMapMagnifier = {
  position: MapMagnifierPoint
  size: MapMagnifierSize
  center: [number, number]
  zoom: number
}

const countrySelectionBoundaryLayerIds = [
  'countries-selected-boundary-110m',
  'countries-selected-boundary-50m',
  'countries-selected-boundary-10m'
] as const
const countryHoverFillLayerIds = [
  'countries-hover-fill-110m',
  'countries-hover-fill-50m',
  'countries-hover-fill-10m'
] as const
const noQuizTargetFeatureIds: Array<string | number> = []

type LabelUpdateRequest = {
  type: 'update'
  bbox: [number, number, number, number]
  zoom: number
  includeMarineLabels: boolean
  requestId: number
}

type SearchableCountry = {
  kind: 'country'
  sourceFeatureId: string | number
  sourceName: string
  displayName: string
  alpha2: string | null
  entityId: string | null
  geometry: Geometry
}

type SearchableCapital = {
  kind: 'capital'
  country: SearchableCountry
  displayName: string
  searchNames: string[]
}

type SearchableMapResult = SearchableCountry | SearchableCapital

type MapInteractionState = {
  resetKey: string | number | undefined
  selectedEntityIds: string[]
  selectedSourceFeatureId: string | number | null
  searchIsOpen: boolean
  searchQuery: string
  selectionSource: 'map' | 'search' | null
  selectedSearchKind?: 'country' | 'capital' | null
}

type PerspectiveSelection = {
  id: string
  geometry: Geometry
  name: string
  sourceFeatureId: string | number
  entityId: string | null
  areaKm2: number | null
}

type PerspectiveDrag = {
  members: PerspectiveSelection[]
  originLatitude: number
  startPointer: { x: number; y: number }
  pointer: { x: number; y: number }
  name: string
  areaKm2: number | null
}

type PerspectiveSelectionBox = {
  start: { x: number; y: number }
  pointer: { x: number; y: number }
  additive: boolean
  clickedFeature: PerspectiveSelection | null
}

function toPerspectiveSelection(feature: InteractiveCountryFeature): PerspectiveSelection | null {
  const sourceFeatureId = feature.properties?.sourceId
  if (typeof sourceFeatureId !== 'string' && typeof sourceFeatureId !== 'number') return null
  const entityId =
    typeof feature.properties?.entityId === 'string' ? feature.properties.entityId : null
  const fallbackName = String(feature.properties?.name ?? feature.properties?.sourceName ?? '')
  const displayName = entityId ? getEntityDisplayName(entityId) : undefined
  const details = getExplorationDetails(sourceFeatureId, fallbackName, entityId)
  return {
    id: entityId ?? `source:${normalizeSourceFeatureId(sourceFeatureId)}`,
    geometry: feature.geometry,
    name: displayName ?? details.name ?? fallbackName,
    sourceFeatureId,
    entityId,
    areaKm2: details.metrics?.areaKm2 ?? null
  }
}

type PerspectiveOverlap = {
  name: string | null
  areaKm2: number | null
}

type ComparisonMapSelection = {
  alpha2: string
  sourceFeatureId: string | number
  entityId: string | null
  name: string
}

type PhysicalMapMarker = {
  id: string
  longitude: number
  latitude: number
  kind: 'river' | 'mountain' | 'range'
  name: string
  detail?: string
  rank: number
  nameEn?: string
  nameEs?: string
  tooltipAlignment?: 'left' | 'center' | 'right'
  tooltipBelow?: boolean
  rangeInfo?: {
    summitCount: number
    highestPeakName: string | null
    highestElevationMeters: number | null
    lengthKm: number | null
    landscape: string
    attendance: string
    hiking: string
    mountaineering: string
  }
}

type SelectedPhysicalFeature = {
  marker: PhysicalMapMarker
  territoryName: string | null
  popupSide: 'left' | 'right'
  popupVertical: 'top' | 'center' | 'bottom'
}

type SelectedMarineFeature = {
  marineId: string
  name: string
  kind: 'sea' | 'ocean'
  longitude: number
  latitude: number
  facts: ReturnType<typeof getMarineWaterFacts>
  popupSide: 'left' | 'right'
  popupVertical: 'top' | 'center' | 'bottom'
}

type PhysicalPointFeature = {
  name: string
  nameEn: string
  nameEs: string
  rank: number
  elevation?: number
  coordinates?: [number, number]
  geometry?: { type: 'Point'; coordinates: [number, number] }
}

type MountainPeakMapFeature = {
  properties: PhysicalPointFeature
  geometry: { coordinates: [number, number] }
}

const majorRiverFilter: FilterSpecification = ['<=', ['get', 'rank'], 3]
const physicalRiverLayerIds = [
  'physical-rivers-major',
  'physical-rivers-regional',
  'physical-rivers-local'
]
const regionalRiverFilter: FilterSpecification = [
  'all',
  ['>', ['get', 'rank'], 3],
  ['<=', ['get', 'rank'], 6]
]
const localRiverFilter: FilterSpecification = ['>', ['get', 'rank'], 6]
const majorPeakFilter: FilterSpecification = ['<=', ['get', 'rank'], 3]
const regionalPeakFilter: FilterSpecification = [
  'all',
  ['>', ['get', 'rank'], 3],
  ['<=', ['get', 'rank'], 6]
]
const localPeakFilter: FilterSpecification = ['>', ['get', 'rank'], 6]

const frenchRegionNames = new Intl.DisplayNames(['fr'], { type: 'region' })
const frenchCountryNameBySourceId = new globalThis.Map<string, string | undefined>([
  ...countryCatalog.map(
    (country) =>
      [
        normalizeSourceFeatureId(country.sourceFeatureId),
        frenchRegionNames.of(country.alpha2)
      ] as const
  ),
  ...additionalMapFlagRegions.map(
    (region) =>
      [
        normalizeSourceFeatureId(region.sourceFeatureId),
        frenchRegionNames.of(region.alpha2)
      ] as const
  )
])
const alpha2BySourceId = new globalThis.Map<string, string>([
  ...countryCatalog.map(
    (country) => [normalizeSourceFeatureId(country.sourceFeatureId), country.alpha2] as const
  ),
  ...additionalMapFlagRegions.map(
    (region) => [normalizeSourceFeatureId(region.sourceFeatureId), region.alpha2] as const
  )
])

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr')
    .trim()
}

function scaleZoomOpacityExpression(expression: unknown, opacityScale: number): unknown {
  if (!Array.isArray(expression) || expression[0] !== 'interpolate') {
    return typeof expression === 'number' ? expression * opacityScale : opacityScale
  }

  const [operator, interpolation, zoomExpression, ...stops] = expression
  const scaledStops: unknown[] = []
  for (let index = 0; index < stops.length; index += 2) {
    const zoomStop = stops[index]
    const stopOpacity = stops[index + 1]
    if (typeof stopOpacity !== 'number') return expression
    scaledStops.push(zoomStop, stopOpacity * opacityScale)
  }

  // MapLibre only accepts zoom-dependent paint expressions when interpolate
  // or step is the outermost expression. Scale each stop instead of wrapping
  // the zoom expression in a multiply or case expression.
  return [operator, interpolation, zoomExpression, ...scaledStops]
}

function getGeometryRings(geometry: Geometry): Position[][] {
  const polygons =
    geometry.type === 'Polygon'
      ? [geometry.coordinates]
      : geometry.type === 'MultiPolygon'
        ? geometry.coordinates
        : []
  return polygons.flatMap((polygon) => polygon.filter((ring) => ring.length >= 3))
}

function getPerspectiveGhostRings(
  geometries: Geometry[],
  map: MapLibreMap,
  drag: PerspectiveDrag
): { x: number; y: number }[][] {
  const destinationLatitude = Math.max(
    -85.05,
    Math.min(85.05, map.unproject([drag.pointer.x, drag.pointer.y]).lat)
  )
  // Keep the source's map distortion at the start; correct only for the latitude change.
  const scale = getPerspectiveMercatorScale(drag.originLatitude, destinationLatitude)
  const rings: { x: number; y: number }[][] = []

  for (const geometry of geometries) {
    for (const ring of getGeometryRings(geometry)) {
      const points = ring.map(([longitude, latitude]) => {
        const projected = map.project([longitude, latitude])
        return transformPerspectiveDragPoint(projected, drag.startPointer, drag.pointer, scale)
      })
      if (points.length >= 3) rings.push(points)
    }
  }

  return rings
}

function getPerspectiveGhostPath(
  geometries: Geometry[],
  map: MapLibreMap,
  drag: PerspectiveDrag
): string {
  return getPerspectiveGhostRings(geometries, map, drag)
    .map(
      (points) => `M ${points.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L ')} Z`
    )
    .join(' ')
}

function getPerspectiveSelectionPath(geometry: Geometry, map: MapLibreMap): string {
  return getGeometryRings(geometry)
    .map(
      (ring) =>
        `M ${ring
          .map(([longitude, latitude]) => {
            const point = map.project([longitude, latitude])
            return `${point.x.toFixed(1)} ${point.y.toFixed(1)}`
          })
          .join(' L ')} Z`
    )
    .join(' ')
}

function isPointInsidePerspectiveGhost(
  point: { x: number; y: number },
  rings: { x: number; y: number }[][]
): boolean {
  let inside = false
  for (const ring of rings) {
    for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
      const currentPoint = ring[index]
      const previousPoint = ring[previous]
      const crossesRay = currentPoint.y > point.y !== previousPoint.y > point.y
      if (
        crossesRay &&
        point.x <
          ((previousPoint.x - currentPoint.x) * (point.y - currentPoint.y)) /
            (previousPoint.y - currentPoint.y) +
            currentPoint.x
      ) {
        inside = !inside
      }
    }
  }
  return inside
}

function getPerspectiveAreaLabel(areaKm2: number | null, locale: string): string {
  if (areaKm2 === null || !Number.isFinite(areaKm2)) return 'ND'
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(areaKm2)} km²`
}

const searchableCountries: SearchableCountry[] = world10mMap.features.flatMap((feature) => {
  const properties = feature.properties as Record<string, unknown> | null
  const sourceName = typeof properties?.sourceName === 'string' ? properties.sourceName : ''
  const sourceFeatureId = properties?.sourceId
  const entityId = typeof properties?.entityId === 'string' ? properties.entityId : null
  const geometry = feature.geometry

  if (
    !sourceName ||
    (typeof sourceFeatureId !== 'string' && typeof sourceFeatureId !== 'number') ||
    !geometry ||
    (geometry.type !== 'Polygon' && geometry.type !== 'MultiPolygon')
  ) {
    return []
  }

  const sourceFeatureKey = normalizeSourceFeatureId(sourceFeatureId)
  const frenchName = frenchCountryNameBySourceId.get(sourceFeatureKey)
  const entity = entityId ? getEntityById(entityId) : undefined
  const entityAlpha2 =
    entity?.kind === 'territory'
      ? (entity.flagAlpha2 ?? getEntityById(entity.sovereignEntityId ?? '')?.alpha2)
      : entity?.alpha2

  return [
    {
      kind: 'country',
      sourceFeatureId,
      sourceName,
      displayName: entityId
        ? (getEntityDisplayName(entityId) ?? sourceName)
        : (frenchName ?? sourceName),
      alpha2: entityAlpha2 ?? alpha2BySourceId.get(sourceFeatureKey) ?? null,
      entityId,
      geometry
    }
  ]
})

const capitalRecordsBySourceId = new globalThis.Map(
  (countryCapitals as { sourceFeatureId: number; capitalName: string }[]).map((record) => [
    String(record.sourceFeatureId),
    record
  ])
)

const searchableCapitalRecords: SearchableCapital[] = searchableCountries.flatMap((country) => {
  const capital = capitalRecordsBySourceId.get(String(country.sourceFeatureId))
  if (!capital) return []

  return [
    {
      kind: 'capital',
      country,
      displayName: capital.capitalName,
      searchNames: getAcceptedCapitalNames(country.alpha2 ?? '', capital.capitalName)
    }
  ]
})

function haveSameLabels(
  previous: FeatureCollection<Point, LabelProperties>,
  next: FeatureCollection<Point, LabelProperties>
): boolean {
  if (previous.features.length !== next.features.length) return false

  return previous.features.every((label, index) => {
    const nextLabel = next.features[index]
    const [longitude, latitude] = label.geometry.coordinates
    const [nextLongitude, nextLatitude] = nextLabel.geometry.coordinates

    return (
      label.properties.name === nextLabel.properties.name &&
      label.properties.entityId === nextLabel.properties.entityId &&
      label.properties.priority === nextLabel.properties.priority &&
      Math.abs(longitude - nextLongitude) < 0.000001 &&
      Math.abs(latitude - nextLatitude) < 0.000001
    )
  })
}

function WorldMap({
  showBorders,
  showTerritories = true,
  showLabels,
  showTimeZones = false,
  showTimeZoneLabels = false,
  showCoordinates = false,
  showCoordinateMarkers = false,
  showReferenceParallels = false,
  quizCountriesOnly = false,
  quizSelectableEntityIds = [],
  quizTargetEntityIds = [],
  physicalQuizActive = false,
  physicalQuizTargetId = null,
  onPhysicalQuizClick,
  showMarineLabels = false,
  showMarineBorders = false,
  measurementToolAvailable = false,
  globeMode = false,
  onToggleGlobeMode,
  allowCameraOrbit = false,
  showFlagTerritories = false,
  showResources = false,
  showRivers = false,
  showMountains = false,
  showSummits = false,
  layerDensities,
  selectedAlpha2s = [],
  territorySelectionMode = false,
  drawingStrokes = [],
  drawingTool = null,
  onDrawingStrokesChange,
  realLayer = null,
  showTopography = false,
  layerOrder = defaultMapLayerOrder,
  layerOpacities = defaultMapLayerOpacities,
  opacityMasks = [],
  editingOpacityMaskId = null,
  onOpacityMaskGeometryChange,
  initialComparisonAlpha2s = [],
  onComparisonSelectionChange,
  opacityMaskPlacement = false,
  opacityMaskPlacementKind = null,
  opacityMaskPlacementDraft = null,
  onOpacityMaskPlace,
  onOpacityMaskSelectionConfirm,
  showSelectionFeedback = false,
  quizEliminatedFeatureIds = [],
  quizChoiceFeatureIds = [],
  marineQuizActive = false,
  onMarineQuizClick,
  quizEliminatedMarineIds = [],
  quizChoiceMarineIds = [],
  showWrongAnswerFeedback = false,
  concealMapSelectionName = false,
  quizTargetFeatureId = null,
  quizTargetFeatureIds = noQuizTargetFeatureIds,
  quizBaseRegion = null,
  quizTargetMaxZoom,
  quizTargetViewKey,
  quizRevealCard,
  showQuizRevealCard = false,
  focusEntityRequest,
  cameraViewRequest,
  onCameraViewChange,
  interactionResetKey,
  onCompareCountries,
  perspectiveComparisonPortal,
  countryAccuracyByAlpha2,
  onCountryDeselected,
  onMapClick,
  mapProximityAttempts = 0,
  onCountrySelected
}: WorldMapProps): JSX.Element {
  const { language, t } = useLanguage()
  const { bindings } = useKeyboardShortcuts()
  const { skin } = useSkin()
  const quizTargetFeatureIdsKey = JSON.stringify(quizTargetFeatureIds)
  const quizTargetEntityIdsKey = JSON.stringify(quizTargetEntityIds)
  const stableQuizTargetFeatureIds = useMemo(() => quizTargetFeatureIds, [quizTargetFeatureIdsKey])
  const stableQuizTargetEntityIds = useMemo(() => quizTargetEntityIds, [quizTargetEntityIdsKey])
  const isMinimalSkin = skin === 'minimal'
  const isMatrixSkin = skin === 'matrix'
  const density = { ...fullMapLayerDensities, ...layerDensities }
  const layerAlpha = (id: keyof MapLayerOpacityValues): number =>
    Math.max(0, Math.min(100, layerOpacities[id] ?? 100)) / 100
  const isManagedLayerVisible = (id: ManagedMapLayerId): boolean => {
    const enabled =
      id === 'texture'
        ? realLayer !== null
        : id === 'topography'
          ? showTopography
          : id === 'territories'
            ? showTerritories
            : id === 'borders'
              ? showBorders
              : id === 'labels'
                ? showLabels && density.labels > 0
                : id === 'rivers'
                  ? showRivers && density.rivers > 0
                  : id === 'mountains'
                    ? showMountains
                    : id === 'summits'
                      ? showSummits && density.mountains > 0
                      : id === 'flags'
                        ? showFlagTerritories && density.flags > 0
                        : showResources && density.resources > 0
    return enabled && layerAlpha(id) > 0
  }
  const imageLayerActive = Boolean(realLayer || showTopography)
  const satelliteTexture =
    realLayer === 'day'
      ? earthDayTexture
      : realLayer === 'night'
        ? earthNightTexture
        : realLayer === 'clouds'
          ? earthCloudTexture
          : transparentMapLayerImage
  const satelliteTextureAssetKey: MapTextureAssetKey | null =
    realLayer === 'night'
      ? 'earth-night-mercator'
      : realLayer === 'clouds'
        ? 'earth-clouds-mercator'
        : realLayer === 'day'
          ? 'earth-day-mercator'
          : null
  const layerStackAlpha = (id: MapLayerStackId): number => {
    const index = layerOrder.indexOf(id)
    return (layerOrder.length - Math.max(0, index)) * 10 + 2
  }
  const [opacityMaskPreview, setOpacityMaskPreview] = useState<{
    maskId: string
    patch: Partial<MapOpacityMask>
  } | null>(null)
  const [draggedOpacityMaskId, setDraggedOpacityMaskId] = useState<string | null>(null)
  const [hoveredOpacityMaskHandleId, setHoveredOpacityMaskHandleId] = useState<string | null>(null)
  const [opacityMaskMultiSelection, setOpacityMaskMultiSelection] = useState(() => ({
    placement: opacityMaskPlacement,
    active: false
  }))
  if (opacityMaskMultiSelection.placement !== opacityMaskPlacement) {
    setOpacityMaskMultiSelection({ placement: opacityMaskPlacement, active: false })
  }
  const opacityMaskMultiSelectionActive = opacityMaskMultiSelection.active
  const setOpacityMaskMultiSelectionActive = (active: boolean): void => {
    setOpacityMaskMultiSelection({ placement: opacityMaskPlacement, active })
  }
  const opacityMaskPreviewRef = useRef<{
    maskId: string
    patch: Partial<MapOpacityMask>
    frame: number | null
  } | null>(null)
  const opacityMaskHandleDragRef = useRef<{
    mask: MapOpacityMask
    handle: ReturnType<typeof getOpacityMaskHandles>[number]
    pointerId: number
    patch: Partial<MapOpacityMask>
  } | null>(null)
  const opacityMaskCollections = useMemo(
    () => opacityMasks.map((mask) => ({ mask, data: getOpacityMaskFeatureCollection(mask) })),
    [opacityMasks]
  )
  const opacityMaskSelectionCount =
    opacityMaskPlacementKind === 'country'
      ? (opacityMaskPlacementDraft?.sourceFeatureIds?.length ??
        Number(opacityMaskPlacementDraft?.sourceFeatureId !== undefined))
      : opacityMaskPlacementKind === 'continent'
        ? (opacityMaskPlacementDraft?.continents?.length ??
          Number(opacityMaskPlacementDraft?.continent !== undefined))
        : 0

  const displayedOpacityMaskCollections = useMemo(
    () =>
      opacityMaskCollections.map(({ mask, data }) => {
        if (opacityMaskPreview?.maskId !== mask.id) return { mask, data }
        const previewMask = { ...mask, ...opacityMaskPreview.patch }
        return { mask: previewMask, data: getOpacityMaskFeatureCollection(previewMask) }
      }),
    [opacityMaskCollections, opacityMaskPreview]
  )
  const territoryOpacityMasks = useMemo(
    () => opacityMaskCollections.filter(({ mask }) => getOpacityMaskTarget(mask) === 'territories'),
    [opacityMaskCollections]
  )
  const maskedWorld110mFlagMap = useMemo(
    () => applyOpacityMasksToTerritories(world110mFlagMap, territoryOpacityMasks),
    [territoryOpacityMasks]
  )
  const maskedWorld50mFlagMap = useMemo(
    () => applyOpacityMasksToTerritories(world50mFlagMap, territoryOpacityMasks),
    [territoryOpacityMasks]
  )
  const maskedWorld10mFlagMap = useMemo(
    () => applyOpacityMasksToTerritories(world10mFlagMap, territoryOpacityMasks),
    [territoryOpacityMasks]
  )
  const territoryMaskIsApplied = territoryOpacityMasks.some(
    ({ mask, data }) => mask.enabled !== false && mask.opacity < 100 && data.features.length > 0
  )
  const mapBackgroundColor =
    realLayer === 'day'
      ? '#153a68'
      : realLayer === 'night' || realLayer === 'clouds'
        ? '#050713'
        : showTopography
          ? '#c7d1d0'
          : isMinimalSkin
            ? '#f2eee5'
            : isMatrixSkin
              ? 'rgba(1, 8, 3, 0.38)'
              : '#101820'
  const [mapLoaded, setMapLoaded] = useState(false)
  const [maskedRasterUrls, setMaskedRasterUrls] = useState<{
    texture: { url: string; sourceUrl: string } | null
    topography: { url: string; sourceUrl: string } | null
  }>({ texture: null, topography: null })
  const maskedRasterUrlSetRef = useRef(new Set<string>())
  const maskedRasterGenerationRef = useRef(0)
  const [mapInstance, setMapInstance] = useState<MapLibreMap | null>(null)
  const [measurementActive, setMeasurementActive] = useState(false)
  const [measurementPoints, setMeasurementPoints] = useState<GeographicCoordinate[]>([])
  const [measurementCursor, setMeasurementCursor] = useState<GeographicCoordinate | null>(null)
  const measurementPointerPointRef = useRef<MapMagnifierPoint | null>(null)
  const [measurementClosed, setMeasurementClosed] = useState(false)
  const [measurementSnapActive, setMeasurementSnapActive] = useState(false)
  const [selectedMeasurementPoints, setSelectedMeasurementPoints] = useState<number[]>([])
  const [measurementPointerDragActive, setMeasurementPointerDragActive] = useState(false)
  const [measurementBoxSelectActive, setMeasurementBoxSelectActive] = useState(false)
  const [measurementBoxScreenRect, setMeasurementBoxScreenRect] = useState<{
    left: number
    top: number
    right: number
    bottom: number
  } | null>(null)
  const measurementLastSelectedIndexRef = useRef<number | null>(null)
  const measurementRangeGestureHandledRef = useRef(false)
  const measurementPointSelectHeldRef = useRef(false)
  const measurementRangeSelectHeldRef = useRef(false)
  const measurementBoxSelectHeldRef = useRef(false)
  const measurementDragRef = useRef<{
    startClientX: number
    startClientY: number
    points: Array<{ index: number; screen: MapLibrePoint }>
    moved: boolean
  } | null>(null)
  const measurementDragDidMoveRef = useRef(false)
  const measurementBoxDragRef = useRef<{
    startClientX: number
    startClientY: number
    startPoint: MapMagnifierPoint
    currentPoint: MapMagnifierPoint
    moved: boolean
  } | null>(null)
  const measurementBoxDidMoveRef = useRef(false)
  const [measurementDistanceUnit, setMeasurementDistanceUnit] = useState<DistanceUnit>('km')
  const [measurementAreaUnit, setMeasurementAreaUnit] = useState<AreaUnit>('km2')
  const [mapHelpOpen, setMapHelpOpen] = useState(false)
  const isMeasurementActive = measurementToolAvailable && measurementActive
  useHeldKeyboardShortcut(
    'map.measurement.selectPoint',
    () => {
      measurementPointSelectHeldRef.current = true
    },
    () => {
      measurementPointSelectHeldRef.current = false
    },
    isMeasurementActive
  )
  useHeldKeyboardShortcut(
    'map.measurement.extendSelection',
    () => {
      measurementRangeSelectHeldRef.current = true
    },
    () => {
      measurementRangeSelectHeldRef.current = false
    },
    isMeasurementActive
  )
  useHeldKeyboardShortcut(
    'map.measurement.boxSelection',
    () => {
      measurementBoxSelectHeldRef.current = true
    },
    () => {
      measurementBoxSelectHeldRef.current = false
    },
    isMeasurementActive
  )
  const mapHelpRef = useRef<HTMLDivElement>(null)
  const [mapMagnifier, setMapMagnifier] = useState<ActiveMapMagnifier | null>(null)
  const mapMagnifierRef = useRef<ActiveMapMagnifier | null>(null)
  const magnifierPointerRef = useRef<MapMagnifierPoint | null>(null)
  const magnifierMapRef = useRef<MapLibreMap | null>(null)
  const magnifierPanRef = useRef<{ x: number; y: number; frame: number | null }>({
    x: 0,
    y: 0,
    frame: null
  })
  const magnifierCameraChangedRef = useRef(false)
  const [mapZoom, setMapZoom] = useState(WORLD_BASE_ZOOM)
  const [perspectiveCorrectionEnabled, setPerspectiveCorrectionEnabled] = useState(false)
  const [perspectiveEntrySelection, setPerspectiveEntrySelection] = useState<
    PerspectiveSelection[]
  >([])
  const [perspectiveSelection, setPerspectiveSelection] = useState<PerspectiveSelection[]>([])
  const [perspectiveSelectionBox, setPerspectiveSelectionBox] =
    useState<PerspectiveSelectionBox | null>(null)
  const [perspectiveDrag, setPerspectiveDrag] = useState<PerspectiveDrag | null>(null)
  const [perspectiveOverlap, setPerspectiveOverlap] = useState<PerspectiveOverlap | null>(null)
  const [perspectiveAdjusting, setPerspectiveAdjusting] = useState(false)
  const [cameraOrbitMode, setCameraOrbitMode] = useState(false)
  const [cameraFreeMode, setCameraFreeMode] = useState(false)
  const [cameraPanMode, setCameraPanMode] = useState(false)
  const [cameraControlsOpen, setCameraControlsOpen] = useState(false)
  const topographyRasterSourceUrl = showTopography
    ? maskedRasterUrls.topography?.sourceUrl === earthTopographyTexture
      ? maskedRasterUrls.topography.url
      : earthTopographyTexture
    : null
  const satelliteRasterSourceUrl = realLayer
    ? maskedRasterUrls.texture?.sourceUrl === satelliteTexture
      ? maskedRasterUrls.texture.url
      : satelliteTexture
    : null
  const globeTextureActive = globeMode || cameraOrbitMode
  const globeTopographyTexture = useWorldMapGlobeTexture(
    topographyRasterSourceUrl,
    'earth-topography-mercator',
    globeTextureActive
  )
  const globeSatelliteTexture = useWorldMapGlobeTexture(
    satelliteRasterSourceUrl,
    satelliteTextureAssetKey ?? 'earth-day-mercator',
    globeTextureActive
  )
  const topographySourceUrl = globeTopographyTexture ?? topographyRasterSourceUrl
  const satelliteSourceUrl = globeSatelliteTexture ?? satelliteRasterSourceUrl
  const [cameraRotation, setCameraRotation] = useState<CameraRotation>({
    yaw: 0,
    pitch: 0,
    roll: 0
  })
  const perspectiveDragRef = useRef<PerspectiveDrag | null>(null)
  const perspectiveSelectionBoxRef = useRef<PerspectiveSelectionBox | null>(null)
  const cameraRotationBeforeOrbitRef = useRef<SavedCameraView | null>(null)
  const cameraUnwrappedYawRef = useRef(0)
  const cameraUnwrappedPitchRef = useRef(0)
  const cameraFreePitchRef = useRef(0)
  const cameraFreeRotationRef = useRef<CameraRotation>({ yaw: 0, pitch: 0, roll: 0 })
  const cameraFreePositionRef = useRef<{
    longitude: number
    latitude: number
    altitude: number
  } | null>(null)
  const cameraFreeRotationApplyingRef = useRef(false)
  const rendersMaskAsLayerTransparency = (id: ManagedMapLayerId): boolean =>
    id === 'texture' || id === 'topography' || (id === 'territories' && territoryMaskIsApplied)
  const drawingPointerActiveRef = useRef(false)
  const [internalComparisonSelectedCountries, setInternalComparisonSelectedCountries] = useState<
    ComparisonMapSelection[]
  >([])
  const initialComparisonAlpha2Key = initialComparisonAlpha2s.join('|')
  const isComparisonSelectionControlled = Boolean(onComparisonSelectionChange)
  const [selectedPhysicalFeature, setSelectedPhysicalFeature] =
    useState<SelectedPhysicalFeature | null>(null)
  const [waterFeatureDetail, setWaterFeatureDetail] = useState<WaterFeatureDetailTarget | null>(
    null
  )
  const [pointerCoordinatesForMap, setPointerCoordinatesForMap] = useState<{
    map: MapLibreMap
    coordinates: {
      longitude: number
      latitude: number
    }
  } | null>(null)
  const pointerCoordinates =
    pointerCoordinatesForMap?.map === mapInstance ? pointerCoordinatesForMap.coordinates : null
  const [optionKeyPressed, setOptionKeyPressed] = useState(false)
  const measurementDistance =
    measurementPoints.length >= 2 ? pathLengthMeters(measurementPoints, measurementClosed) : null
  const measurementSelectionDistance =
    selectedMeasurementPoints.length >= 2
      ? selectedPathLengthMeters(measurementPoints, selectedMeasurementPoints)
      : null
  const measurementArea =
    measurementClosed && measurementPoints.length >= 3
      ? sphericalPolygonAreaSquareMeters(measurementPoints)
      : null
  const measurementSelectionArea =
    selectedMeasurementPoints.length >= 3
      ? selectedPolygonAreaSquareMeters(measurementPoints, selectedMeasurementPoints)
      : null
  const updateMeasurementCursor = useCallback(
    (coordinate: GeographicCoordinate, screenPoint: MapMagnifierPoint, map = mapInstance): void => {
      measurementPointerPointRef.current = screenPoint
      if (!isMeasurementActive || !map || measurementClosed || measurementPoints.length < 3) {
        setMeasurementSnapActive(false)
        setMeasurementCursor((current) =>
          current &&
          current[0].toFixed(6) === coordinate[0].toFixed(6) &&
          current[1].toFixed(6) === coordinate[1].toFixed(6)
            ? current
            : coordinate
        )
        return
      }
      const firstPoint = map.project(measurementPoints[0])
      if (Math.hypot(firstPoint.x - screenPoint.x, firstPoint.y - screenPoint.y) <= 16) {
        setMeasurementSnapActive(true)
        setMeasurementCursor(measurementPoints[0])
      } else {
        setMeasurementSnapActive(false)
        setMeasurementCursor((current) =>
          current &&
          current[0].toFixed(6) === coordinate[0].toFixed(6) &&
          current[1].toFixed(6) === coordinate[1].toFixed(6)
            ? current
            : coordinate
        )
      }
    },
    [
      isMeasurementActive,
      mapInstance,
      measurementClosed,
      measurementPoints,
      setMeasurementCursor,
      setMeasurementSnapActive
    ]
  )
  const measurementLineData = useMemo(
    () =>
      createMeasurementLineData(
        measurementPoints,
        measurementCursor,
        measurementClosed,
        selectedMeasurementPoints
      ),
    [measurementClosed, measurementCursor, measurementPoints, selectedMeasurementPoints]
  )
  const measurementPointData = useMemo(
    () =>
      createMeasurementPointData(
        measurementPoints,
        selectedMeasurementPoints,
        measurementSnapActive
      ),
    [measurementPoints, measurementSnapActive, selectedMeasurementPoints]
  )
  const measurementBoxData = useMemo<FeatureCollection<Polygon> | null>(() => {
    if (!measurementBoxScreenRect || !mapInstance) return null
    const { left, top, right, bottom } = measurementBoxScreenRect
    const coordinates = [
      [left, top],
      [right, top],
      [right, bottom],
      [left, bottom],
      [left, top]
    ].map(([x, y]) => {
      const location = mapInstance.unproject([x, y])
      return [location.lng, location.lat] as GeographicCoordinate
    })
    return {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: { type: 'Polygon', coordinates: [coordinates] },
          properties: {}
        }
      ]
    }
  }, [mapInstance, measurementBoxScreenRect])
  const formatMeasurementNumber = useCallback(
    (value: number): string =>
      value.toLocaleString(language === 'fr' ? 'fr-FR' : language === 'es' ? 'es-ES' : 'en-US', {
        maximumFractionDigits: value < 10 ? 3 : 1
      }),
    [language]
  )
  useEffect(() => {
    if (!mapHelpOpen) return
    const closeMapHelpOutside = (event: PointerEvent): void => {
      if (!mapHelpRef.current?.contains(event.target as Node)) setMapHelpOpen(false)
    }
    const closeMapHelpOnEscape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setMapHelpOpen(false)
    }
    document.addEventListener('pointerdown', closeMapHelpOutside, true)
    document.addEventListener('keydown', closeMapHelpOnEscape, true)
    return () => {
      document.removeEventListener('pointerdown', closeMapHelpOutside, true)
      document.removeEventListener('keydown', closeMapHelpOnEscape, true)
    }
  }, [mapHelpOpen])
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Alt') setOptionKeyPressed(true)
    }
    const handleKeyUp = (event: KeyboardEvent): void => {
      if (event.key === 'Alt') setOptionKeyPressed(false)
    }
    const clearModifier = (): void => setOptionKeyPressed(false)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', clearModifier)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', clearModifier)
    }
  }, [])
  const setActiveMapMagnifier = useCallback(
    (next: ActiveMapMagnifier | null): void => {
      mapMagnifierRef.current = next
      document.body?.classList.toggle('map-magnifier-active', next !== null)
      document.body?.classList.toggle(
        'map-magnifier-pointer-locked',
        next !== null && document.pointerLockElement === mapInstance?.getCanvas()
      )
      if (!next) {
        const pendingPan = magnifierPanRef.current
        if (pendingPan.frame !== null) window.cancelAnimationFrame(pendingPan.frame)
        pendingPan.x = 0
        pendingPan.y = 0
        pendingPan.frame = null
      }
      setMapMagnifier(next)
    },
    [mapInstance]
  )
  const handleMagnifierMapReady = useCallback(
    (map: MapLibreMap | null): void => {
      magnifierMapRef.current = map
      const active = mapMagnifierRef.current
      if (!map || !active || !mapInstance) return
      const focus = mapInstance.unproject([active.position.x, active.position.y])
      map.jumpTo({
        center: [focus.lng, focus.lat],
        zoom: active.zoom,
        bearing: mapInstance.getBearing(),
        pitch: mapInstance.getPitch(),
        roll: mapInstance.getRoll()
      })
    },
    [mapInstance]
  )
  const finalizeMagnifierCameraMove = useCallback((): void => {
    if (!mapInstance || !magnifierCameraChangedRef.current) return
    magnifierCameraChangedRef.current = false
    mapInstance.fire('moveend')
  }, [mapInstance])
  const handleMagnifierShiftKeyDown = useCallback(
    (pointer: MapMagnifierPoint): void => {
      if (!mapInstance || perspectiveCorrectionEnabled) return
      const size = { ...MAP_MAGNIFIER_BASE_SIZE }
      const canvas = mapInstance.getCanvas()
      // Keep the hidden system pointer exactly under the loupe reticle.
      // Clamping the loupe center near the viewport edges made the two drift apart.
      const position = pointer
      const center = mapInstance.unproject([position.x, position.y])
      if (isMeasurementActive) {
        updateMeasurementCursor([center.lng, center.lat], position, mapInstance)
      }
      magnifierPointerRef.current = pointer
      try {
        const pointerLockRequest = canvas.requestPointerLock()
        if (pointerLockRequest instanceof Promise) {
          void pointerLockRequest.catch(() => undefined)
        }
      } catch {
        // The loupe remains usable with ordinary cursor tracking if pointer lock is unavailable.
      }
      setActiveMapMagnifier({
        position,
        size,
        center: [center.lng, center.lat],
        zoom: getMapMagnifierZoom(mapInstance.getZoom())
      })
    },
    [
      isMeasurementActive,
      mapInstance,
      perspectiveCorrectionEnabled,
      setActiveMapMagnifier,
      updateMeasurementCursor
    ]
  )
  const handleMagnifierShiftKeyUp = useCallback((): void => {
    setActiveMapMagnifier(null)
    magnifierPointerRef.current = null
    if (mapInstance && document.pointerLockElement === mapInstance.getCanvas()) {
      document.exitPointerLock()
    }
    finalizeMagnifierCameraMove()
  }, [finalizeMagnifierCameraMove, mapInstance, setActiveMapMagnifier])
  useEffect(() => {
    const canvas = mapInstance?.getCanvas()
    if (!canvas) return
    const syncPointerLockState = (): void => {
      document.body?.classList.toggle(
        'map-magnifier-pointer-locked',
        Boolean(mapMagnifierRef.current && document.pointerLockElement === canvas)
      )
    }
    document.addEventListener('pointerlockchange', syncPointerLockState)
    document.addEventListener('pointerlockerror', syncPointerLockState)
    syncPointerLockState()
    return () => {
      document.removeEventListener('pointerlockchange', syncPointerLockState)
      document.removeEventListener('pointerlockerror', syncPointerLockState)
      document.body?.classList.remove('map-magnifier-pointer-locked')
    }
  }, [mapInstance])
  useEffect(() => {
    const clearMagnifier = (): void => {
      handleMagnifierShiftKeyUp()
    }
    window.addEventListener('blur', clearMagnifier)
    return () => {
      window.removeEventListener('blur', clearMagnifier)
      if (mapInstance && document.pointerLockElement === mapInstance.getCanvas()) {
        document.exitPointerLock()
      }
    }
  }, [handleMagnifierShiftKeyUp, mapInstance])
  useEffect(() => {
    const resizeMagnifier = (event: WheelEvent): void => {
      const active = mapMagnifierRef.current
      if (!active) return
      event.preventDefault()
      event.stopImmediatePropagation()
      const axis = getMapMagnifierWheelAxis(event.deltaX, event.deltaY)
      if (!axis) return
      const direction = getMapMagnifierScrollPreference() === 'inverted' ? -1 : 1
      const size =
        axis === 'horizontal'
          ? scaleMapMagnifierSize(active.size, -event.deltaX * direction)
          : active.size
      const zoom =
        axis === 'vertical'
          ? adjustMapMagnifierZoom(
              active.zoom,
              event.deltaY * direction,
              mapInstance?.getZoom() ?? 0
            )
          : active.zoom
      setActiveMapMagnifier({ ...active, size, zoom })
    }
    document.addEventListener('wheel', resizeMagnifier, { capture: true, passive: false })
    return () => document.removeEventListener('wheel', resizeMagnifier, true)
  }, [mapInstance, setActiveMapMagnifier])
  const opacityMaskHoverTargets = useMemo(
    () =>
      opacityMaskCollections.map(({ mask, data }) => ({
        id: mask.id,
        targetLayerId: getOpacityMaskTarget(mask),
        features: data.features.map((feature) => ({
          geometry: feature.geometry,
          bounds: getOpacityMaskGeometryBounds(feature.geometry)
        }))
      })),
    [opacityMaskCollections]
  )
  const optionHoveredOpacityMaskId = useMemo(() => {
    if (!optionKeyPressed || !pointerCoordinates) return null
    const position: [number, number] = [pointerCoordinates.longitude, pointerCoordinates.latitude]
    const masksByTopmost = [...opacityMaskHoverTargets].sort(
      (first, second) =>
        layerOrder.indexOf(`mask:${second.id}`) - layerOrder.indexOf(`mask:${first.id}`)
    )
    return (
      masksByTopmost.find(({ targetLayerId, features }) => {
        return (
          targetLayerId !== null &&
          isManagedLayerVisible(targetLayerId) &&
          features.some(
            ({ geometry, bounds }) =>
              bounds.some((featureBounds) => isPositionInsideMaskBounds(position, featureBounds)) &&
              isPositionInsideMaskGeometry(geometry, position)
          )
        )
      })?.id ?? null
    )
  }, [
    opacityMaskHoverTargets,
    isManagedLayerVisible,
    layerOrder,
    optionKeyPressed,
    pointerCoordinates
  ])
  const visibleOpacityMaskHandleIds = useMemo(
    () =>
      new Set(
        [
          editingOpacityMaskId,
          optionHoveredOpacityMaskId,
          draggedOpacityMaskId,
          hoveredOpacityMaskHandleId
        ].filter((id): id is string => id !== null)
      ),
    [
      editingOpacityMaskId,
      optionHoveredOpacityMaskId,
      draggedOpacityMaskId,
      hoveredOpacityMaskHandleId
    ]
  )
  const [mapViewRevision, setMapViewRevision] = useState(0)
  const [resourceOverlayRevision, setResourceOverlayRevision] = useState(0)
  const [savedQuizTargetView, setSavedQuizTargetView] = useState<{
    key: string
    center: [number, number]
    zoom: number
  } | null>(null)
  const savedQuizTargetViewRef = useRef<typeof savedQuizTargetView>(null)
  const [globeLabelRevision, setGlobeLabelRevision] = useState(0)
  const flagOverlayRafRef = useRef<number | null>(null)
  const lastGlobeOverlayUpdateRef = useRef(0)
  const [clickMarker, setClickMarker] = useState<{
    longitude: number
    latitude: number
    id: number
    interactionResetKey: string | number | undefined
  } | null>(null)
  const [proximityMarker, setProximityMarker] = useState<{
    longitude: number
    latitude: number
    proximity: MapProximityResult
    id: number
    interactionResetKey: string | number | undefined
    showWithBorders: boolean
  } | null>(null)
  const [selectionBoundaryResetKey, setSelectionBoundaryResetKey] = useState<
    string | number | undefined | null
  >(null)
  const [wrongAnswerTarget, setWrongAnswerTarget] = useState<WrongAnswerTarget | null>(null)
  const clickMarkerIdRef = useRef(0)
  const proximityMarkerIdRef = useRef(0)
  const proximityMarkerTimeoutRef = useRef<number | null>(null)
  const wrongAnswerIdRef = useRef(0)
  const [interactionState, setInteractionState] = useState<MapInteractionState>(() => ({
    resetKey: interactionResetKey,
    selectedEntityIds: [],
    selectedSourceFeatureId: null,
    searchIsOpen: false,
    searchQuery: '',
    selectionSource: null
  }))
  const [hoveredCountry, setHoveredCountry] = useState<{
    entityId: string | null
    sourceFeatureId: string | number
  } | null>(null)
  const countryClickHandlerRef = useRef<(event: MapLayerMouseEvent) => void>(() => undefined)
  const activeInteractionState =
    interactionState.resetKey === interactionResetKey
      ? interactionState
      : {
          resetKey: interactionResetKey,
          selectedEntityIds: [],
          selectedSourceFeatureId: null,
          searchIsOpen: false,
          searchQuery: '',
          selectionSource: null
        }
  const selectedEntityIds = activeInteractionState.selectedEntityIds
  const selectedSourceFeatureId = activeInteractionState.selectedSourceFeatureId
  const searchIsOpen = activeInteractionState.searchIsOpen
  const searchQuery = activeInteractionState.searchQuery
  const {
    keyboardPreselectionFeatureRef,
    keyboardSelectionActiveRef,
    clearKeyboardPreselection,
    handleCountryHover,
    handleCountryLeave
  } = useWorldMapCountrySelection({
    map: mapInstance,
    perspectiveCorrectionEnabled,
    opacityMaskPlacement,
    searchIsOpen,
    searchQuery,
    countryClickHandlerRef,
    setHoveredCountry,
    onShiftKeyDown: handleMagnifierShiftKeyDown,
    onShiftKeyUp: handleMagnifierShiftKeyUp,
    suppressNearbyTerritoryShortcut: isMeasurementActive
  })
  useEffect(() => {
    if (!mapMagnifier || !mapInstance) return
    clearKeyboardPreselection()
    const point = mapMagnifier.position
    const center = mapInstance.unproject([point.x, point.y])
    const feature = getCountryFeatureAtPoint(mapInstance, point)
    handleCountryHover({
      type: 'mousemove',
      target: mapInstance,
      originalEvent: new MouseEvent('mousemove'),
      point: new MapLibrePoint(point.x, point.y),
      lngLat: center,
      features: feature ? [feature] : [],
      preventDefault: () => undefined,
      defaultPrevented: false
    } as unknown as MapLayerMouseEvent)
  }, [clearKeyboardPreselection, handleCountryHover, mapInstance, mapMagnifier])
  useEffect(() => {
    if (!mapInstance) return
    const handleRelativePointerMove = (event: MouseEvent | PointerEvent): void => {
      const active = mapMagnifierRef.current
      if (!active || (!event.movementX && !event.movementY)) return
      const pendingPan = magnifierPanRef.current
      pendingPan.x += event.movementX
      pendingPan.y += event.movementY
      if (pendingPan.frame === null) {
        pendingPan.frame = window.requestAnimationFrame(() => {
          const pan = magnifierPanRef.current
          pan.frame = null
          const x = pan.x
          const y = pan.y
          pan.x = 0
          pan.y = 0
          const currentMagnifier = mapMagnifierRef.current
          if (!currentMagnifier) return
          if (x || y) {
            const zoomRatio = 2 ** (currentMagnifier.zoom - mapInstance.getZoom())
            const movementScale = Math.max(MAP_MAGNIFIER_SLOWDOWN, zoomRatio)
            const direction = getMapMagnifierScrollPreference() === 'inverted' ? 1 : -1
            mapInstance.panBy([(x * direction) / movementScale, (y * direction) / movementScale], {
              duration: 0
            })
            magnifierCameraChangedRef.current = true
          }
          const point = currentMagnifier.position
          const center = mapInstance.unproject([point.x, point.y])
          if (isMeasurementActive) {
            updateMeasurementCursor([center.lng, center.lat], point, mapInstance)
          }
          magnifierMapRef.current?.jumpTo({
            center: [center.lng, center.lat],
            zoom: currentMagnifier.zoom,
            bearing: mapInstance.getBearing(),
            pitch: mapInstance.getPitch(),
            roll: mapInstance.getRoll()
          })
          clearKeyboardPreselection()
          const feature = getCountryFeatureAtPoint(mapInstance, point)
          handleCountryHover({
            type: 'mousemove',
            target: mapInstance,
            originalEvent: event,
            point: new MapLibrePoint(point.x, point.y),
            lngLat: center,
            features: feature ? [feature] : [],
            preventDefault: () => undefined,
            defaultPrevented: false
          } as unknown as MapLayerMouseEvent)
        })
      }
      event.stopImmediatePropagation()
    }
    const handleLockedPointerMove = (event: PointerEvent): void => {
      if (document.pointerLockElement !== mapInstance.getCanvas()) return
      handleRelativePointerMove(event)
    }
    const handleUnlockedMouseMove = (event: MouseEvent): void => {
      if (document.pointerLockElement === mapInstance.getCanvas()) return
      handleRelativePointerMove(event)
    }
    document.addEventListener('pointermove', handleLockedPointerMove, true)
    document.addEventListener('mousemove', handleUnlockedMouseMove, true)
    return () => {
      document.removeEventListener('pointermove', handleLockedPointerMove, true)
      document.removeEventListener('mousemove', handleUnlockedMouseMove, true)
    }
  }, [
    clearKeyboardPreselection,
    handleCountryHover,
    isMeasurementActive,
    mapInstance,
    updateMeasurementCursor
  ])
  useEffect(() => {
    if (!mapInstance) return
    const selectMagnifierTarget = (event: MouseEvent): void => {
      const active = mapMagnifierRef.current
      if (!active) return
      if (event.button !== 0) return
      const point = active.position
      const center = mapInstance.unproject([point.x, point.y])
      const preselectedFeature = keyboardPreselectionFeatureRef.current
      const feature = preselectedFeature ?? getCountryFeatureAtPoint(mapInstance, point)
      if (preselectedFeature) keyboardSelectionActiveRef.current = true
      countryClickHandlerRef.current({
        type: 'click',
        target: mapInstance,
        originalEvent: event,
        point: new MapLibrePoint(point.x, point.y),
        lngLat: center,
        features: feature ? [feature] : [],
        preventDefault: () => event.preventDefault(),
        defaultPrevented: event.defaultPrevented
      } as unknown as MapLayerMouseEvent)
    }
    const handleLoupePointerUp = (event: PointerEvent): void => {
      if (!mapMagnifierRef.current) return
      event.preventDefault()
      event.stopImmediatePropagation()
      selectMagnifierTarget(event)
    }
    const handleLoupeClick = (event: MouseEvent): void => {
      if (!mapMagnifierRef.current) return
      event.preventDefault()
      event.stopImmediatePropagation()
      // Pointer-origin clicks were already handled at pointerup. Keep this
      // path for keyboard-generated clicks, which have detail === 0.
      if (event.detail === 0) selectMagnifierTarget(event)
    }
    document.addEventListener('pointerup', handleLoupePointerUp, true)
    document.addEventListener('click', handleLoupeClick, true)
    return () => {
      document.removeEventListener('pointerup', handleLoupePointerUp, true)
      document.removeEventListener('click', handleLoupeClick, true)
    }
  }, [mapInstance])
  const comparisonSelectedCountries = useMemo<ComparisonMapSelection[]>(() => {
    if (!isComparisonSelectionControlled) return internalComparisonSelectedCountries
    return initialComparisonAlpha2Key
      .split('|')
      .filter(Boolean)
      .flatMap((alpha2) => {
        const country = countryCatalog.find((entry) => entry.alpha2 === alpha2)
        if (!country) return []
        const sourceFeatureId = country.sourceFeatureId
        return [
          {
            alpha2,
            sourceFeatureId,
            entityId: null,
            name:
              frenchCountryNameBySourceId.get(normalizeSourceFeatureId(sourceFeatureId)) ??
              country.countryName
          }
        ]
      })
  }, [
    initialComparisonAlpha2Key,
    internalComparisonSelectedCountries,
    isComparisonSelectionControlled
  ])
  const currentQuizTargetViewKey =
    quizTargetViewKey ??
    (quizTargetFeatureIds.length > 0
      ? quizTargetFeatureIds.map(String).join(':')
      : quizTargetFeatureId === null
        ? ''
        : String(quizTargetFeatureId))
  const comparisonSelectedEntityIds = useMemo(
    () =>
      comparisonSelectedCountries.flatMap((country) =>
        country.entityId ? [country.entityId] : []
      ),
    [comparisonSelectedCountries]
  )
  const comparisonSelectedSourceFeatureIds = useMemo(
    () => comparisonSelectedCountries.map((country) => country.sourceFeatureId),
    [comparisonSelectedCountries]
  )

  const selectedAlpha2SourceFeatureIds = useMemo(
    () =>
      countryCatalog
        .filter((country) => selectedAlpha2s.includes(country.alpha2))
        .map((country) => country.sourceFeatureId),
    [selectedAlpha2s]
  )
  const mapOverlaySelectedEntityIds = useMemo(
    () => [...new Set([...selectedEntityIds, ...comparisonSelectedEntityIds])],
    [comparisonSelectedEntityIds, selectedEntityIds]
  )
  const opacityMaskPlacementPreview = useMemo(() => {
    if (!opacityMaskPlacement || !opacityMaskPlacementDraft) return null

    const previewMask: MapOpacityMask = {
      ...opacityMaskPlacementDraft,
      id: '__opacity-mask-placement-preview__'
    }
    if (previewMask.kind === 'circle' || previewMask.kind === 'rectangle') {
      if (!pointerCoordinates) return null
      previewMask.center = [pointerCoordinates.longitude, pointerCoordinates.latitude]
    } else {
      if (!hoveredCountry) return null
      if (previewMask.kind === 'country') {
        const sourceFeatureIds =
          previewMask.sourceFeatureIds ??
          (previewMask.sourceFeatureId !== undefined ? [previewMask.sourceFeatureId] : [])
        previewMask.sourceFeatureId = undefined
        previewMask.sourceFeatureIds = [
          ...new globalThis.Map(
            [...sourceFeatureIds, hoveredCountry.sourceFeatureId].map(
              (sourceFeatureId) =>
                [normalizeSourceFeatureId(sourceFeatureId), sourceFeatureId] as const
            )
          ).values()
        ]
      } else {
        const hoveredCatalogCountry = countryCatalog.find(
          (country) =>
            normalizeSourceFeatureId(country.sourceFeatureId) ===
            normalizeSourceFeatureId(hoveredCountry.sourceFeatureId)
        )
        if (!hoveredCatalogCountry) return null
        const continent = getContinentIdForCountry(hoveredCatalogCountry.alpha2)
        if (!continent) return null
        const continents =
          previewMask.continents ?? (previewMask.continent ? [previewMask.continent] : [])
        previewMask.continent = undefined
        previewMask.continents = [...new Set([...continents, continent])]
      }
    }

    const data = getOpacityMaskFeatureCollection(previewMask)
    return data.features.length > 0 ? { data } : null
  }, [hoveredCountry, opacityMaskPlacement, opacityMaskPlacementDraft, pointerCoordinates])

  useEffect(() => {
    let cancelled = false
    const generation = ++maskedRasterGenerationRef.current
    let previewTimer = 0
    let finalTimer = 0
    const collectRasterMasks = (targetLayerId: ManagedMapLayerId): RasterOpacityMask[] =>
      opacityMaskCollections.flatMap(({ mask, data }) => {
        if (
          mask.enabled === false ||
          getOpacityMaskTarget(mask) !== targetLayerId ||
          mask.opacity >= 100 ||
          data.features.length === 0
        )
          return []
        // Punch each feature separately. Combining several territories into one
        // even-odd path makes overlapping polygons cancel each other out.
        return data.features.map((feature) => ({
          geometry: feature.geometry,
          opacity: mask.opacity
        }))
      })

    const textureMasks = realLayer ? collectRasterMasks('texture') : []
    const topographyMasks = showTopography ? collectRasterMasks('topography') : []
    const releaseUrls = (urls: {
      texture: { url: string; sourceUrl: string } | null
      topography: { url: string; sourceUrl: string } | null
    }): void => {
      for (const item of [urls.texture, urls.topography]) {
        if (!item) continue
        URL.revokeObjectURL(item.url)
        maskedRasterUrlSetRef.current.delete(item.url)
      }
    }
    const renderMaskedRaster = async (maxDimension: number, quality: number): Promise<boolean> => {
      const next: {
        texture: { url: string; sourceUrl: string } | null
        topography: { url: string; sourceUrl: string } | null
      } = { texture: null, topography: null }
      try {
        if (textureMasks.length > 0) {
          if (!satelliteTextureAssetKey)
            throw new Error('Aucune imagerie satellite active pour ce masque')
          const url = await createMaskedTextureUrl(
            satelliteTexture,
            satelliteTextureAssetKey,
            textureMasks,
            maxDimension,
            quality
          )
          maskedRasterUrlSetRef.current.add(url)
          next.texture = { url, sourceUrl: satelliteTexture }
        }
        if (topographyMasks.length > 0) {
          const url = await createMaskedTextureUrl(
            earthTopographyTexture,
            'earth-topography-mercator',
            topographyMasks,
            maxDimension,
            quality
          )
          maskedRasterUrlSetRef.current.add(url)
          next.topography = { url, sourceUrl: earthTopographyTexture }
        }
      } catch (error) {
        releaseUrls(next)
        next.texture = null
        next.topography = null
        console.warn('Impossible d’appliquer le masque au calque raster.', error)
      }

      if (cancelled || generation !== maskedRasterGenerationRef.current) {
        releaseUrls(next)
        return false
      }

      setMaskedRasterUrls((current) => {
        for (const item of [current.texture, current.topography]) {
          if (!item || item.url === next.texture?.url || item.url === next.topography?.url) continue
          window.setTimeout(() => {
            URL.revokeObjectURL(item.url)
            maskedRasterUrlSetRef.current.delete(item.url)
          }, 5000)
        }
        return next
      })
      return true
    }

    previewTimer = window.setTimeout(() => {
      void renderMaskedRaster(PREVIEW_MASKED_TEXTURE_DIMENSION, 0.66).then((rendered) => {
        if (!rendered || cancelled) return
        finalTimer = window.setTimeout(() => {
          void renderMaskedRaster(MAX_MASKED_TEXTURE_DIMENSION, 0.84)
        }, 500)
      })
    }, 70)

    return () => {
      cancelled = true
      window.clearTimeout(previewTimer)
      window.clearTimeout(finalTimer)
    }
  }, [
    opacityMaskCollections,
    realLayer,
    satelliteTexture,
    satelliteTextureAssetKey,
    showTopography
  ])

  useEffect(
    () => () => {
      for (const url of maskedRasterUrlSetRef.current) URL.revokeObjectURL(url)
      maskedRasterUrlSetRef.current.clear()
    },
    []
  )

  useEffect(
    () => () => {
      const frame = opacityMaskPreviewRef.current?.frame
      if (frame !== null && frame !== undefined) window.cancelAnimationFrame(frame)
    },
    []
  )

  useEffect(() => {
    if (!mapInstance?.getLayer('background')) return
    mapInstance.setPaintProperty('background', 'background-color', mapBackgroundColor)
  }, [mapBackgroundColor, mapInstance])

  useEffect(() => {
    if (!mapLoaded || !mapInstance) return
    const layerIdsForStackItem = (id: MapLayerStackId): string[] => {
      if (id.startsWith('mask:')) {
        const maskId = id.slice(5)
        return [`opacity-mask-layer-${maskId}`, `opacity-mask-outline-${maskId}`]
      }
      switch (id) {
        case 'texture':
          return ['real-earth-imagery-raster']
        case 'topography':
          return ['earth-topography-raster']
        case 'territories':
          return [
            ...countryFillLayerIds,
            'low-zoom-country-boundary-fallbacks',
            'medium-zoom-country-boundary-fallbacks'
          ]
        case 'borders':
          return ['countries-borders-110m', 'countries-borders-50m', 'countries-borders-10m']
        case 'labels':
          return ['countries-labels', 'low-zoom-country-marker-symbols']
        case 'rivers':
          return physicalRiverLayerIds
        case 'summits':
          return [
            'physical-mountain-peaks-major',
            'physical-mountain-peaks-regional',
            'physical-mountain-peaks-local'
          ]
        default:
          return []
      }
    }

    let scheduledFrame: number | null = null
    const applyLayerOrder = (): void => {
      scheduledFrame = null
      const styleLayers = mapInstance.getStyle()?.layers
      if (!styleLayers) return

      // The manager reads top-to-bottom; MapLibre renders style layers bottom-to-top.
      // Reconcile whenever React or MapLibre adds/updates layers. Do not wait for
      // isStyleLoaded(): replacing a raster image can keep the style in a loading
      // state, and a dropped idle event would otherwise leave the stack stale.
      const orderedLayerIds = [...layerOrder].reverse().flatMap(layerIdsForStackItem)
      const desiredLayerIds = [
        ...orderedLayerIds,
        ...countryHoverFillLayerIds,
        ...wrongAnswerFillLayerIds,
        ...countrySelectionBoundaryLayerIds,
        ...(opacityMaskPlacement
          ? ['opacity-mask-placement-preview-fill', 'opacity-mask-placement-preview-outline']
          : []),
        'small-country-selection-highlight',
        ...(isMeasurementActive
          ? [
              'measurement-box-selection-fill',
              'measurement-box-selection-outline',
              'measurement-path-line',
              'measurement-selected-line',
              'measurement-preview-line',
              'measurement-point-circles',
              'measurement-point-labels'
            ]
          : [])
      ].filter((id, index, ids) => ids.indexOf(id) === index && mapInstance.getLayer(id))
      const desiredIds = new Set(desiredLayerIds)
      const currentLayerIds = styleLayers
        .map((layer) => layer.id)
        .filter((id) => desiredIds.has(id))
      if (
        desiredLayerIds.length === currentLayerIds.length &&
        desiredLayerIds.every((id, index) => id === currentLayerIds[index])
      )
        return

      for (const layerId of desiredLayerIds) mapInstance.moveLayer(layerId)
    }
    const scheduleLayerOrder = (): void => {
      if (scheduledFrame !== null) return
      scheduledFrame = window.requestAnimationFrame(applyLayerOrder)
    }

    mapInstance.on('load', scheduleLayerOrder)
    mapInstance.on('styledata', scheduleLayerOrder)
    mapInstance.on('idle', scheduleLayerOrder)
    scheduleLayerOrder()
    return () => {
      mapInstance.off('load', scheduleLayerOrder)
      mapInstance.off('styledata', scheduleLayerOrder)
      mapInstance.off('idle', scheduleLayerOrder)
      if (scheduledFrame !== null) window.cancelAnimationFrame(scheduledFrame)
    }
  }, [
    layerOrder,
    mapInstance,
    mapLoaded,
    showBorders,
    showLabels,
    showRivers,
    showSummits,
    showTerritories,
    realLayer,
    showTopography,
    opacityMaskCollections,
    showWrongAnswerFeedback,
    opacityMaskPlacement,
    isMeasurementActive
  ])

  useEffect(() => {
    if (!mapInstance) return

    let latestPosition: { longitude: number; latitude: number } | null = null
    let frame: number | null = null
    const updatePosition = (event: MapMouseEvent): void => {
      latestPosition = {
        longitude: event.lngLat.lng,
        latitude: event.lngLat.lat
      }
      if (frame !== null) return
      frame = window.requestAnimationFrame(() => {
        frame = null
        const next = latestPosition
        if (!next) return
        setPointerCoordinatesForMap((current) =>
          current?.map === mapInstance &&
          current.coordinates.longitude.toFixed(4) === next.longitude.toFixed(4) &&
          current.coordinates.latitude.toFixed(4) === next.latitude.toFixed(4)
            ? current
            : { map: mapInstance, coordinates: next }
        )
      })
    }
    const clearPosition = (): void => {
      latestPosition = null
      if (frame !== null) {
        window.cancelAnimationFrame(frame)
        frame = null
      }
      setPointerCoordinatesForMap((current) => (current?.map === mapInstance ? null : current))
    }

    mapInstance.on('mousemove', updatePosition)
    mapInstance.on('mouseout', clearPosition)
    return () => {
      mapInstance.off('mousemove', updatePosition)
      mapInstance.off('mouseout', clearPosition)
      if (frame !== null) window.cancelAnimationFrame(frame)
    }
  }, [mapInstance])

  useEffect(() => {
    if (!mapInstance || !perspectiveCorrectionEnabled) return

    let latestPointer: { x: number; y: number } | null = null
    let frame: number | null = null
    const movePointer = (event: PointerEvent): void => {
      if (!perspectiveDragRef.current && !perspectiveSelectionBoxRef.current) return
      const bounds = mapInstance.getCanvasContainer().getBoundingClientRect()
      latestPointer = {
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top
      }
      if (frame !== null) return
      frame = window.requestAnimationFrame(() => {
        frame = null
        const pointer = latestPointer
        if (!pointer) return
        const drag = perspectiveDragRef.current
        if (drag) {
          const next = { ...drag, pointer }
          perspectiveDragRef.current = next
          setPerspectiveDrag(next)
        }
        const selectionBox = perspectiveSelectionBoxRef.current
        if (selectionBox) {
          const next = { ...selectionBox, pointer }
          perspectiveSelectionBoxRef.current = next
          setPerspectiveSelectionBox(next)
        }
      })
    }
    const endGesture = (event: PointerEvent, cancelled = false): void => {
      if (frame !== null) {
        window.cancelAnimationFrame(frame)
        frame = null
      }
      const selectionBox = perspectiveSelectionBoxRef.current
      if (selectionBox && !cancelled) {
        const bounds = mapInstance.getCanvasContainer().getBoundingClientRect()
        const pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
        const left = Math.min(selectionBox.start.x, pointer.x)
        const top = Math.min(selectionBox.start.y, pointer.y)
        const right = Math.max(selectionBox.start.x, pointer.x)
        const bottom = Math.max(selectionBox.start.y, pointer.y)
        if (Math.hypot(right - left, bottom - top) >= 4) {
          const layers = countryFillLayerIds.filter((layerId) => mapInstance.getLayer(layerId))
          const enclosed = mapInstance
            .queryRenderedFeatures(
              [
                [left, top],
                [right, bottom]
              ],
              { layers }
            )
            .filter((feature) => isCountryFillFeature(feature as InteractiveCountryFeature))
            .map((feature) => toPerspectiveSelection(feature as InteractiveCountryFeature))
            .filter((feature): feature is PerspectiveSelection => feature !== null)
          setPerspectiveSelection((current) =>
            selectPerspectiveRectangle(current, enclosed, selectionBox.additive)
          )
        } else if (selectionBox.additive && selectionBox.clickedFeature) {
          setPerspectiveSelection((current) =>
            togglePerspectiveSelection(current, selectionBox.clickedFeature!)
          )
        } else if (!selectionBox.additive) {
          setPerspectiveSelection([])
        }
      }
      latestPointer = null
      perspectiveSelectionBoxRef.current = null
      setPerspectiveSelectionBox(null)
      perspectiveDragRef.current = null
      setPerspectiveDrag(null)
      setPerspectiveOverlap(null)
      setPerspectiveAdjusting(false)
    }
    const cancelGesture = (event: PointerEvent): void => endGesture(event, true)

    window.addEventListener('pointermove', movePointer)
    window.addEventListener('pointerup', endGesture)
    window.addEventListener('pointercancel', cancelGesture)
    return () => {
      window.removeEventListener('pointermove', movePointer)
      window.removeEventListener('pointerup', endGesture)
      window.removeEventListener('pointercancel', cancelGesture)
      if (frame !== null) window.cancelAnimationFrame(frame)
    }
  }, [mapInstance, perspectiveCorrectionEnabled])

  const isPerspectiveDragging = perspectiveDrag !== null
  const activePerspectiveOverlap =
    mapInstance && perspectiveCorrectionEnabled && isPerspectiveDragging ? perspectiveOverlap : null

  useEffect(() => {
    if (!mapInstance || !perspectiveCorrectionEnabled || !isPerspectiveDragging) return

    const layers = countryFillLayerIds.filter((layerId) => mapInstance.getLayer(layerId))
    let disposed = false
    const updateOverlap = (): void => {
      const drag = perspectiveDragRef.current
      if (disposed || !drag || !layers.length) return

      const rings = getPerspectiveGhostRings(
        drag.members.map((member) => member.geometry),
        mapInstance,
        drag
      )
      let minX = Number.POSITIVE_INFINITY
      let maxX = Number.NEGATIVE_INFINITY
      let minY = Number.POSITIVE_INFINITY
      let maxY = Number.NEGATIVE_INFINITY
      for (const ring of rings) {
        for (const point of ring) {
          minX = Math.min(minX, point.x)
          maxX = Math.max(maxX, point.x)
          minY = Math.min(minY, point.y)
          maxY = Math.max(maxY, point.y)
        }
      }
      if (!Number.isFinite(minX + maxX + minY + maxY)) return
      const canvas = mapInstance.getCanvas()
      minX = Math.max(0, minX)
      maxX = Math.min(canvas.clientWidth, maxX)
      minY = Math.max(0, minY)
      maxY = Math.min(canvas.clientHeight, maxY)
      if (maxX <= minX || maxY <= minY) return

      const overlapCounts = new globalThis.Map<
        string,
        {
          feature: InteractiveCountryFeature
          count: number
        }
      >()
      const gridSize = 7
      for (let row = 0; row < gridSize; row += 1) {
        for (let column = 0; column < gridSize; column += 1) {
          const point = {
            x: minX + ((column + 0.5) / gridSize) * (maxX - minX),
            y: minY + ((row + 0.5) / gridSize) * (maxY - minY)
          }
          if (!isPointInsidePerspectiveGhost(point, rings)) continue

          const feature = mapInstance
            .queryRenderedFeatures([point.x, point.y], { layers })
            .find((candidate) => isCountryFillFeature(candidate as InteractiveCountryFeature)) as
            InteractiveCountryFeature | undefined
          if (!feature) continue

          const sourceFeatureId = feature.properties?.sourceId
          if (typeof sourceFeatureId !== 'string' && typeof sourceFeatureId !== 'number') continue
          const entityId =
            typeof feature.properties?.entityId === 'string' ? feature.properties.entityId : null
          if (
            drag.members.some(
              (member) =>
                normalizeSourceFeatureId(sourceFeatureId) ===
                  normalizeSourceFeatureId(member.sourceFeatureId) ||
                (member.entityId !== null && entityId === member.entityId)
            )
          )
            continue

          const key = `${entityId ?? ''}:${normalizeSourceFeatureId(sourceFeatureId)}`
          const current = overlapCounts.get(key)
          overlapCounts.set(key, { feature, count: (current?.count ?? 0) + 1 })
        }
      }

      let bestOverlap: { feature: InteractiveCountryFeature; count: number } | null = null
      for (const overlap of overlapCounts.values()) {
        if (!bestOverlap || overlap.count > bestOverlap.count) bestOverlap = overlap
      }

      let nextOverlap: PerspectiveOverlap
      if (!bestOverlap) {
        nextOverlap = { name: null, areaKm2: null }
      } else {
        const feature = bestOverlap.feature
        const sourceFeatureId = feature.properties?.sourceId as string | number
        const entityId =
          typeof feature.properties?.entityId === 'string' ? feature.properties.entityId : null
        const fallbackName = String(
          feature.properties?.name ?? feature.properties?.sourceName ?? ''
        )
        const name = entityId ? getEntityDisplayName(entityId) : undefined
        const details = getExplorationDetails(sourceFeatureId, fallbackName, entityId)
        nextOverlap = {
          name: name ?? details.name ?? fallbackName,
          areaKm2: details.metrics?.areaKm2 ?? null
        }
      }

      setPerspectiveOverlap((current) =>
        current?.name === nextOverlap.name && current.areaKm2 === nextOverlap.areaKm2
          ? current
          : nextOverlap
      )
    }

    updateOverlap()
    const interval = window.setInterval(updateOverlap, 100)
    return () => {
      disposed = true
      window.clearInterval(interval)
    }
  }, [mapInstance, perspectiveCorrectionEnabled, isPerspectiveDragging])

  const updateInteractionState = (updates: Partial<MapInteractionState>): void => {
    setInteractionState((current) => ({
      ...(current.resetKey === interactionResetKey
        ? current
        : {
            resetKey: interactionResetKey,
            selectedEntityIds: [],
            selectedSourceFeatureId: null,
            searchIsOpen: false,
            searchQuery: '',
            selectionSource: null
          }),
      ...updates,
      resetKey: interactionResetKey
    }))
  }

  const mapRef = useRef<MapRef>(null)

  const captureFreeCameraPosition = useCallback((map: MapLibreMap): void => {
    // MapLibre exposes the camera position on its active transform (the Map
    // wrapper currently exposes only the inverse camera calculation publicly).
    const position = map._camera.transform.getCameraLngLat()
    cameraFreePositionRef.current = {
      longitude: position.lng,
      latitude: position.lat,
      altitude: map._camera.transform.getCameraAltitude()
    }
  }, [])

  const applyFreeCameraRotation = useCallback(
    (map: MapLibreMap, rotation: CameraRotation): void => {
      if (!cameraFreePositionRef.current) captureFreeCameraPosition(map)
      const position = cameraFreePositionRef.current
      if (!position) return

      cameraFreeRotationRef.current = rotation
      cameraFreeRotationApplyingRef.current = true
      try {
        map.jumpTo(
          map.calculateCameraOptionsFromCameraLngLatAltRotation(
            [position.longitude, position.latitude],
            position.altitude,
            rotation.yaw,
            rotation.pitch,
            rotation.roll
          )
        )
      } finally {
        cameraFreeRotationApplyingRef.current = false
      }
    },
    [captureFreeCameraPosition]
  )

  const rotateGlobeAroundItsCenter = useCallback(
    (map: MapLibreMap, yawDelta: number, pitchDelta: number): void => {
      const center = map.getCenter()
      const current = mapOrientationQuaternion(center.lng, center.lat, map.getBearing())
      const yawRotation = cameraAxisQuaternion(0, -yawDelta)
      const pitchRotation = cameraAxisQuaternion(1, pitchDelta)
      // Compose in the globe's local frame so slider-sized yaw and pitch steps stay
      // proportional near the poles. Quaternion rotation still carries through a pole;
      // only the displayed longitude/bearing representation changes there.
      const delta = multiplyCameraOrientations(pitchRotation, yawRotation)
      const next = cameraMapOrientation(multiplyCameraOrientations(current, delta))
      map.jumpTo({
        center: [next.longitude, next.latitude],
        bearing: next.bearing,
        pitch: 0
      })
    },
    []
  )

  useWorldMapCameraWheel({
    map: mapInstance,
    cameraOrbitMode,
    cameraFreeMode,
    cameraPanMode,
    cameraControlsOpen,
    cameraFreeRotationRef,
    cameraUnwrappedYawRef,
    cameraUnwrappedPitchRef,
    cameraFreePitchRef,
    captureFreeCameraPosition,
    applyFreeCameraRotation,
    rotateGlobeAroundItsCenter,
    setCameraFreeMode,
    setCameraPanMode,
    setCameraRotation
  })

  const disablePerspectiveForCameraOrbit = useCallback((): void => {
    perspectiveDragRef.current = null
    setPerspectiveDrag(null)
    setPerspectiveOverlap(null)
    setPerspectiveAdjusting(false)
    setPerspectiveCorrectionEnabled(false)
  }, [])
  const {
    toggleCameraOrbitMode,
    changeCameraAxis,
    resetCameraAnchorToEarthCenter,
    toggleCameraControls
  } = useWorldMapCameraCommands({
    mapRef,
    cameraOrbitMode,
    cameraFreeMode,
    cameraRotationBeforeOrbitRef,
    cameraFreePositionRef,
    cameraFreeRotationRef,
    cameraFreePitchRef,
    cameraUnwrappedYawRef,
    cameraUnwrappedPitchRef,
    setCameraOrbitMode,
    setCameraFreeMode,
    setCameraPanMode,
    setCameraControlsOpen,
    setCameraRotation,
    captureFreeCameraPosition,
    applyFreeCameraRotation,
    resetPerspectiveCorrection: disablePerspectiveForCameraOrbit
  })

  useEffect(() => {
    if (!focusEntityRequest) return
    const map = mapRef.current?.getMap()
    if (!map) return

    const territory = world10mMap.features.find(
      (feature) => feature.properties?.entityId === focusEntityRequest.entityId
    )
    const bounds = territory?.geometry ? getGeometryBounds(territory.geometry) : null
    if (!bounds) return

    map.fitBounds(
      [
        [bounds[0], bounds[1]],
        [bounds[2], bounds[3]]
      ],
      { padding: 56, maxZoom: 8, duration: 700 }
    )
  }, [focusEntityRequest])

  useEffect(() => {
    if (!cameraViewRequest || !mapLoaded) return
    const map = mapRef.current?.getMap()
    if (!map) return
    const restoredState = getRestoredCameraViewState(cameraViewRequest)
    map.setMaxPitch(Math.max(85, cameraViewRequest.pitch))
    map.jumpTo({
      center: [cameraViewRequest.longitude, cameraViewRequest.latitude],
      zoom: cameraViewRequest.zoom,
      bearing: cameraViewRequest.bearing,
      pitch: cameraViewRequest.pitch,
      roll: cameraViewRequest.roll
    })
    setCameraOrbitMode(restoredState.orbitMode)
    setCameraFreeMode(restoredState.freeMode)
    setCameraPanMode(false)
    if (restoredState.orbitMode) {
      map.setMaxPitch(180)
      cameraUnwrappedYawRef.current = restoredState.unwrappedYaw
      cameraUnwrappedPitchRef.current = restoredState.unwrappedPitch
      if (restoredState.freeMode) {
        captureFreeCameraPosition(map)
        cameraFreePitchRef.current = cameraViewRequest.pitch
        cameraFreeRotationRef.current = restoredState.freeRotation
      }
    } else {
      cameraFreePositionRef.current = null
    }
    cameraUnwrappedYawRef.current = restoredState.unwrappedYaw
    cameraUnwrappedPitchRef.current = restoredState.unwrappedPitch
    setCameraRotation(restoredState.rotation)
    // A sequence number is the request protocol: apply each saved view once even if its object is reconstructed.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- request fields are immutable for a given sequence.
  }, [cameraViewRequest?.sequence, captureFreeCameraPosition, mapLoaded])

  const workerRef = useRef<Worker | null>(null)
  const workerReadyRef = useRef(false)
  const workerBusyRef = useRef(false)
  const pendingLabelUpdateRef = useRef<LabelUpdateRequest | null>(null)
  const latestLabelRequestId = useRef(0)
  const globeLabelsRequestedRef = useRef(false)

  const [visibleLabels, setVisibleLabels] = useState<FeatureCollection<Point, LabelProperties>>({
    type: 'FeatureCollection',
    features: []
  })
  const [visibleMarineLabels, setVisibleMarineLabels] = useState<
    FeatureCollection<Point, MarineLabelProperties>
  >({
    type: 'FeatureCollection',
    features: []
  })
  const [marineBoundaryLines, setMarineBoundaryLines] = useState<
    FeatureCollection<LineString, MarineBoundaryProperties>
  >({ type: 'FeatureCollection', features: [] })
  const [selectedMarineBoundaryLines, setSelectedMarineBoundaryLines] = useState<
    FeatureCollection<LineString, MarineBoundaryProperties>
  >({ type: 'FeatureCollection', features: [] })
  const [selectedMarineFeature, setSelectedMarineFeature] = useState<SelectedMarineFeature | null>(
    null
  )
  const marineHoverNameRef = useRef<string | null>(null)
  const marineHoverTimeoutRef = useRef<number | null>(null)
  const marineAnimationFrameRef = useRef<number | null>(null)

  const scheduleFlagOverlayUpdate = useCallback((): void => {
    if (
      (!showFlagTerritories && !showResources && !showRivers && !showMountains && !showSummits) ||
      flagOverlayRafRef.current !== null
    )
      return
    flagOverlayRafRef.current = window.requestAnimationFrame(() => {
      flagOverlayRafRef.current = null
      const map = mapRef.current?.getMap()
      if (!map) return
      setMapZoom(map.getZoom())
      setMapViewRevision((current) => current + 1)
    })
  }, [showFlagTerritories, showResources, showRivers, showMountains, showSummits])

  useEffect(() => {
    if (!mapLoaded) return
    const map = mapRef.current?.getMap()
    if (!map) return

    const projection = cameraOrbitMode
      ? { type: 'globe' }
      : globeMode
        ? {
            type: [
              'interpolate',
              ['linear'],
              ['zoom'],
              GLOBE_TRANSITION_END_ZOOM,
              // MapLibre interpolates through vertical-perspective; `globe` here
              // is treated as an already-complete projection and causes a snap.
              'vertical-perspective',
              GLOBE_TRANSITION_START_ZOOM,
              'mercator'
            ]
          }
        : { type: 'mercator' }

    map.setProjection(projection as Parameters<MapLibreMap['setProjection']>[0])
    scheduleFlagOverlayUpdate()
    setResourceOverlayRevision((current) => current + 1)
  }, [cameraOrbitMode, globeMode, mapLoaded, scheduleFlagOverlayUpdate])

  useKeyboardShortcut('map.panTool', () => setCameraPanMode(true), cameraOrbitMode)
  useKeyboardShortcut('map.selectionCursor', () => setCameraPanMode(false), cameraOrbitMode)
  useKeyboardShortcut('map.toggleCameraOrbit', toggleCameraOrbitMode, allowCameraOrbit)
  useKeyboardShortcut('map.toggleCameraControls', toggleCameraControls, allowCameraOrbit)
  useKeyboardShortcut('map.recenterCameraAnchor', resetCameraAnchorToEarthCenter, cameraOrbitMode)
  useKeyboardShortcut(
    'map.zoomIn',
    () => mapRef.current?.getMap().zoomIn({ duration: 250 }),
    mapInstance !== null
  )
  useKeyboardShortcut(
    'map.zoomOut',
    () => mapRef.current?.getMap().zoomOut({ duration: 250 }),
    mapInstance !== null
  )
  useKeyboardShortcut(
    'map.placeMaskAtCenter',
    () => {
      if (!opacityMaskPlacement || !mapInstance) return
      const center = mapInstance.getCenter()
      const supportsMultiSelection =
        opacityMaskPlacementKind === 'country' || opacityMaskPlacementKind === 'continent'
      if (supportsMultiSelection) {
        const country = getCountryFeatureAtPoint(mapInstance, mapInstance.project(center))
        const id = country?.properties?.sourceId
        if (typeof id !== 'string' && typeof id !== 'number') return
        setOpacityMaskMultiSelectionActive(true)
        onOpacityMaskPlace?.([center.lng, center.lat], id, true)
      } else {
        onOpacityMaskPlace?.([center.lng, center.lat], undefined, false)
      }
      mapInstance.getCanvas().focus()
    },
    opacityMaskPlacement && Boolean(onOpacityMaskPlace) && mapInstance !== null
  )
  useKeyboardShortcut(
    'map.confirmMaskSelection',
    () => onOpacityMaskSelectionConfirm?.(),
    opacityMaskPlacement &&
      (opacityMaskPlacementKind === 'country' || opacityMaskPlacementKind === 'continent') &&
      opacityMaskSelectionCount > 0
  )
  useKeyboardShortcut('navigation.focusSearch', () => {
    const searchInput = document.querySelector<HTMLInputElement>('.map-search-input')
    if (searchInput?.getClientRects().length) searchInput.focus()
  })

  useEffect(
    () => () => {
      if (flagOverlayRafRef.current !== null) {
        window.cancelAnimationFrame(flagOverlayRafRef.current)
      }
    },
    []
  )

  useEffect(
    () => () => {
      if (proximityMarkerTimeoutRef.current !== null) {
        window.clearTimeout(proximityMarkerTimeoutRef.current)
      }
    },
    []
  )

  useEffect(() => {
    if (!showBorders) return
    const timeoutId = window.setTimeout(() => {
      setProximityMarker(null)
      setClickMarker(null)
      if (proximityMarkerTimeoutRef.current !== null) {
        window.clearTimeout(proximityMarkerTimeoutRef.current)
        proximityMarkerTimeoutRef.current = null
      }
    }, 0)
    return () => window.clearTimeout(timeoutId)
  }, [showBorders])

  const activeClickMarker =
    clickMarker?.interactionResetKey === interactionResetKey &&
    showSelectionFeedback &&
    !showBorders
      ? clickMarker
      : null
  const activeProximityMarker =
    (!showBorders || proximityMarker?.showWithBorders) &&
    proximityMarker?.interactionResetKey === interactionResetKey
      ? proximityMarker
      : null
  const activeWrongAnswerTarget =
    showWrongAnswerFeedback && wrongAnswerTarget?.interactionResetKey === interactionResetKey
      ? wrongAnswerTarget
      : null
  const selectionBoundaryOpacity = selectionBoundaryResetKey === interactionResetKey ? 1 : 0

  const wrongAnswerFeatureFilter = getWrongAnswerFeatureFilter(activeWrongAnswerTarget) as
    FilterSpecification | undefined

  useWorldMapWrongAnswerFeedback({
    map: mapInstance,
    mapLoaded,
    target: activeWrongAnswerTarget,
    setTarget: setWrongAnswerTarget
  })

  useEffect(() => {
    scheduleFlagOverlayUpdate()
  }, [
    hoveredCountry,
    mapLoaded,
    scheduleFlagOverlayUpdate,
    selectedEntityIds,
    selectedSourceFeatureId,
    showBorders,
    showLabels,
    visibleLabels,
    quizTargetFeatureId,
    selectionBoundaryOpacity
  ])

  const searchableCapitals = useMemo(
    () =>
      searchableCapitalRecords.map((capital) => ({
        ...capital,
        displayName: capital.country.alpha2
          ? getLocalizedCapitalName(capital.country.alpha2, capital.displayName, language)
          : capital.displayName
      })),
    [language]
  )

  const searchResults = useMemo<SearchableMapResult[]>(() => {
    const query = normalizeSearchText(searchQuery)
    if (!query) return []

    const matchingCountries = searchableCountries.filter((country) =>
      [country.displayName, country.sourceName].some((name) =>
        normalizeSearchText(name).startsWith(query)
      )
    )
    const matchingCapitals = searchableCapitals.filter(
      (capital) =>
        capital.searchNames.some((name) => normalizeSearchText(name).startsWith(query)) ||
        normalizeSearchText(capital.displayName).startsWith(query)
    )

    return [...matchingCountries, ...matchingCapitals].sort((first, second) => {
      if (first.kind !== second.kind) return first.kind === 'country' ? -1 : 1
      return first.displayName.localeCompare(second.displayName, language)
    })
  }, [language, searchQuery, searchableCapitals])

  const selectedCapitalWasChosen =
    activeInteractionState.selectionSource === 'search' &&
    activeInteractionState.selectedSearchKind === 'capital'
  const selectedSearchCountry =
    searchIsOpen ||
    (showSelectionFeedback && activeInteractionState.selectionSource === 'map') ||
    selectedCapitalWasChosen
      ? null
      : searchableCountries.find((country) => country.displayName === searchQuery)

  const selectedSearchCapital =
    searchIsOpen || !selectedCapitalWasChosen
      ? null
      : (searchableCapitals.find(
          (capital) =>
            capital.displayName === searchQuery &&
            (String(capital.country.sourceFeatureId) ===
              String(activeInteractionState.selectedSourceFeatureId) ||
              (capital.country.entityId !== null &&
                activeInteractionState.selectedEntityIds.includes(capital.country.entityId)))
        ) ?? null)

  const sendLabelUpdate = useCallback((request: LabelUpdateRequest): void => {
    const worker = workerRef.current
    if (!worker || !workerReadyRef.current) return

    workerBusyRef.current = true
    worker.postMessage(request)
  }, [])

  const selectSearchResult = (result: SearchableMapResult): void => {
    const country = result.kind === 'capital' ? result.country : result
    const accepted = onCountrySelected?.(
      country.sourceFeatureId,
      country.displayName,
      country.entityId
    )
    if (accepted === false) return

    const entity = country.entityId ? getEntityById(country.entityId) : undefined
    const nextSelectedEntityIds = country.entityId
      ? entity?.kind === 'territory'
        ? [country.entityId]
        : getRelatedEntityIds(country.entityId)
      : []
    updateInteractionState({
      selectedEntityIds: nextSelectedEntityIds,
      selectedSourceFeatureId: nextSelectedEntityIds.length ? null : country.sourceFeatureId,
      searchIsOpen: false,
      searchQuery: result.displayName,
      selectionSource: 'search',
      selectedSearchKind: result.kind
    })

    if (showSelectionFeedback) setSelectionBoundaryResetKey(interactionResetKey)
    const bounds = getGeometryBounds(country.geometry)
    const map = mapRef.current?.getMap()
    if (bounds && map) {
      map.fitBounds(
        [
          [bounds[0], bounds[1]],
          [bounds[2], bounds[3]]
        ],
        { padding: 56, maxZoom: 7, duration: 700 }
      )
    }
  }

  const updateVisibleLabels = useCallback((): void => {
    const map = mapRef.current
    const worker = workerRef.current

    if (!map || !worker || !workerReadyRef.current) return

    const mapInstance = map.getMap()
    const canvas = mapInstance.getCanvas()
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (width <= 0 || height <= 0) return

    const zoom = mapInstance.getZoom()
    let bbox: [number, number, number, number]
    if ((globeMode || cameraOrbitMode) && zoom < GLOBE_TRANSITION_START_ZOOM) {
      // Screen-corner unprojection is not a reliable viewport on a sphere:
      // it can leave out countries on the visible hemisphere. Load all anchors
      // once, then let the globe projection show the ones facing the camera.
      bbox = [-180, -90, 180, 90]
    } else {
      // Keep label anchors far enough from the canvas edge for their text to fit.
      const horizontalInset = Math.min(60, width * 0.1)
      const verticalInset = Math.min(24, height * 0.08)
      const corners = [
        mapInstance.unproject([horizontalInset, verticalInset]),
        mapInstance.unproject([width - horizontalInset, verticalInset]),
        mapInstance.unproject([width - horizontalInset, height - verticalInset]),
        mapInstance.unproject([horizontalInset, height - verticalInset])
      ]
      const longitudes = corners.map((corner) => corner.lng)
      const latitudes = corners.map((corner) => corner.lat)

      bbox = [
        Math.min(...longitudes),
        Math.min(...latitudes),
        Math.max(...longitudes),
        Math.max(...latitudes)
      ]
    }
    const requestId = latestLabelRequestId.current + 1
    latestLabelRequestId.current = requestId

    const request: LabelUpdateRequest = {
      type: 'update',
      bbox,
      // Stable precision avoids recomputing every country label at each globe
      // zoom step; their geographic anchors do not change while the globe moves.
      zoom:
        (globeMode || cameraOrbitMode) && zoom < GLOBE_TRANSITION_START_ZOOM
          ? GLOBE_TRANSITION_END_ZOOM
          : zoom,
      includeMarineLabels: showMarineLabels,
      requestId
    }

    if (workerBusyRef.current) {
      pendingLabelUpdateRef.current = request
      return
    }

    sendLabelUpdate(request)
  }, [cameraOrbitMode, globeMode, sendLabelUpdate, showMarineLabels])
  const updateVisibleLabelsRef = useRef(updateVisibleLabels)

  useLayoutEffect(() => {
    updateVisibleLabelsRef.current = updateVisibleLabels
  }, [updateVisibleLabels])

  useEffect(() => {
    if (mapLoaded) updateVisibleLabels()
  }, [mapLoaded, showMarineLabels, updateVisibleLabels])

  const focusOnQuizTarget = useCallback(
    (moveToTarget = true): void => {
      const map = mapRef.current?.getMap()
      if (!map) return

      const targetIds = stableQuizTargetFeatureIds.length
        ? stableQuizTargetFeatureIds
        : quizTargetFeatureId === null
          ? []
          : [quizTargetFeatureId]
      if (targetIds.length === 0 && stableQuizTargetEntityIds.length === 0) return

      const normalizedTargetIds = new Set(targetIds.map(normalizeSourceFeatureId))
      const targetEntityIds = new Set(stableQuizTargetEntityIds)
      const targetFeatures =
        targetEntityIds.size > 0
          ? world10mMap.features.filter((feature) =>
              targetEntityIds.has(String(feature.properties?.entityId ?? ''))
            )
          : world10m.features.filter((feature) => {
              const sourceFeatureId = feature.properties?.sourceId
              return (
                (typeof sourceFeatureId === 'string' || typeof sourceFeatureId === 'number') &&
                normalizedTargetIds.has(normalizeSourceFeatureId(sourceFeatureId))
              )
            })
      const targetBounds = targetFeatures.flatMap((feature) => {
        const bounds = feature.geometry ? getGeometryBounds(feature.geometry) : null
        return bounds ? [bounds] : []
      })
      const bounds = targetBounds.length
        ? targetBounds.reduce<[number, number, number, number]>(
            (combined, current) => [
              Math.min(combined[0], current[0]),
              Math.min(combined[1], current[1]),
              Math.max(combined[2], current[2]),
              Math.max(combined[3], current[3])
            ],
            [...targetBounds[0]]
          )
        : null

      const focusBounds =
        bounds &&
        targetIds.length === 1 &&
        smallCountryHighlightFeatureIds.has(normalizeSourceFeatureId(targetIds[0]))
          ? (() => {
              const centerLongitude = (bounds[0] + bounds[2]) / 2
              const centerLatitude = (bounds[1] + bounds[3]) / 2
              const longitudeSpan = Math.max(4.2, bounds[2] - bounds[0])
              const latitudeSpan = Math.max(3.2, bounds[3] - bounds[1])
              return [
                centerLongitude - longitudeSpan / 2,
                Math.max(-85, centerLatitude - latitudeSpan / 2),
                centerLongitude + longitudeSpan / 2,
                Math.min(85, centerLatitude + latitudeSpan / 2)
              ] as [number, number, number, number]
            })()
          : bounds

      if (focusBounds) {
        const viewKey = currentQuizTargetViewKey || targetIds.map(String).join(':')
        const padding = showQuizRevealCard
          ? {
              top: 56,
              right: Math.min(350, map.getCanvas().clientWidth * 0.62),
              bottom: 56,
              left: 56
            }
          : quizTargetMaxZoom !== undefined
            ? 112
            : 64
        const maxZoom = quizTargetMaxZoom ?? (showQuizRevealCard ? 9.5 : 10)
        const targetBounds: [[number, number], [number, number]] = [
          [focusBounds[0], focusBounds[1]],
          [focusBounds[2], focusBounds[3]]
        ]
        const targetCamera = map.cameraForBounds(targetBounds, { padding, maxZoom })
        if (targetCamera?.center && typeof targetCamera.zoom === 'number') {
          const center = LngLat.convert(targetCamera.center).toArray()
          const savedView = { key: viewKey, center, zoom: targetCamera.zoom }
          if (savedQuizTargetViewRef.current?.key !== viewKey) {
            savedQuizTargetViewRef.current = savedView
            setSavedQuizTargetView(savedView)
          }
        }
        if (moveToTarget) {
          map.fitBounds(targetBounds, {
            padding,
            maxZoom,
            duration: 650
          })
        }
      }
    },
    [
      stableQuizTargetEntityIds,
      quizTargetFeatureId,
      stableQuizTargetFeatureIds,
      quizTargetMaxZoom,
      currentQuizTargetViewKey,
      showQuizRevealCard
    ]
  )

  const focusOnQuizBaseView = useCallback((): void => {
    const map = mapRef.current?.getMap()
    if (!map) return

    if (quizBaseRegion === 'world') {
      map.easeTo({ center: [0, 0], zoom: WORLD_BASE_ZOOM, duration: 650 })
      return
    }

    const regionBounds = quizBaseRegion ? getQuizRegionFocusBounds(quizBaseRegion) : null
    if (regionBounds) {
      // Keep the quick target-view button available while the base view frames
      // the whole continent.
      if (
        quizTargetFeatureId !== null ||
        stableQuizTargetFeatureIds.length > 0 ||
        stableQuizTargetEntityIds.length > 0
      ) {
        focusOnQuizTarget(false)
      }
      const padding = Math.min(48, map.getCanvas().clientWidth * 0.04)
      map.fitBounds(regionBounds, {
        padding,
        maxZoom: 3.4,
        duration: 650
      })
      return
    }

    focusOnQuizTarget()
  }, [
    focusOnQuizTarget,
    quizBaseRegion,
    stableQuizTargetEntityIds,
    quizTargetFeatureId,
    stableQuizTargetFeatureIds
  ])

  useEffect(() => {
    if (!mapLoaded) return

    if (
      quizTargetFeatureId !== null ||
      stableQuizTargetFeatureIds.length > 0 ||
      stableQuizTargetEntityIds.length > 0 ||
      quizBaseRegion !== null
    ) {
      // Quiz setup panels can change the map container size in the same commit
      // that starts a session. Resize after layout settles before fitting the
      // continent or target bounds, otherwise MapLibre may retain the prior view.
      const frame = window.requestAnimationFrame(() => {
        const map = mapRef.current?.getMap()
        if (!map) return
        map.resize()
        focusOnQuizBaseView()
      })
      return () => window.cancelAnimationFrame(frame)
    }

    if (interactionResetKey !== undefined) {
      mapRef.current?.getMap().easeTo({
        center: [0, 0],
        zoom: WORLD_BASE_ZOOM,
        duration: 650
      })
    }
    return undefined
  }, [
    focusOnQuizBaseView,
    interactionResetKey,
    mapLoaded,
    quizBaseRegion,
    stableQuizTargetEntityIds,
    quizTargetFeatureId,
    stableQuizTargetFeatureIds
  ])

  useEffect(() => {
    const worker = new Worker(new URL('../workers/labelWorker.ts', import.meta.url), {
      type: 'module'
    })

    workerRef.current = worker

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data

      if (message.type === 'ready') {
        workerReadyRef.current = true
        updateVisibleLabelsRef.current()
        return
      }

      if (message.type === 'labels' && message.labels) {
        workerBusyRef.current = false
        if (message.requestId === latestLabelRequestId.current) {
          setVisibleLabels((current) =>
            haveSameLabels(current, message.labels!) ? current : message.labels!
          )
          if (message.marineLabels) setVisibleMarineLabels(message.marineLabels)
        }

        const pendingUpdate = pendingLabelUpdateRef.current
        if (pendingUpdate) {
          pendingLabelUpdateRef.current = null
          sendLabelUpdate(pendingUpdate)
        }
      }
    }

    worker.onerror = (error) => {
      console.error('Erreur du Worker des étiquettes :', error)
    }

    worker.postMessage({
      type: 'init',
      countries: world10m
    })

    return () => {
      workerReadyRef.current = false
      workerBusyRef.current = false
      pendingLabelUpdateRef.current = null
      workerRef.current = null
      worker.terminate()
    }
  }, [sendLabelUpdate])

  const showMapProximityFeedback = (
    longitude: number,
    latitude: number,
    attemptCount = mapProximityAttempts,
    sourceFeatureId?: string | number,
    entityId?: string | null
  ): void => {
    if (showBorders && attemptCount < 3) return
    const proximity = onMapClick?.([longitude, latitude], sourceFeatureId, entityId)
    if (proximity === null || proximity === undefined) return

    proximityMarkerIdRef.current += 1
    const markerId = proximityMarkerIdRef.current
    setProximityMarker({
      longitude,
      latitude,
      proximity,
      id: markerId,
      interactionResetKey,
      showWithBorders: showBorders
    })

    if (proximityMarkerTimeoutRef.current !== null) {
      window.clearTimeout(proximityMarkerTimeoutRef.current)
    }
    proximityMarkerTimeoutRef.current = window.setTimeout(() => {
      setProximityMarker((current) => (current?.id === markerId ? null : current))
      proximityMarkerTimeoutRef.current = null
    }, 1500)
  }

  const clearMapProximityFeedback = (): void => {
    setProximityMarker(null)
    if (proximityMarkerTimeoutRef.current !== null) {
      window.clearTimeout(proximityMarkerTimeoutRef.current)
      proximityMarkerTimeoutRef.current = null
    }
  }

  const selectCountryAtCoordinates = (longitude: number, latitude: number): string | null => {
    if (!mapInstance) return null
    const layers = countryFillLayerIds.filter((layerId) => Boolean(mapInstance.getLayer(layerId)))
    if (!layers.length) return null

    const point = mapInstance.project([longitude, latitude])
    const feature = mapInstance
      .queryRenderedFeatures(point, { layers })
      .find(
        (candidate) =>
          candidate.geometry.type === 'Polygon' || candidate.geometry.type === 'MultiPolygon'
      )
    if (!feature) {
      updateInteractionState({
        selectedEntityIds: [],
        selectedSourceFeatureId: null,
        searchIsOpen: false,
        searchQuery: '',
        selectionSource: null
      })
      setSelectionBoundaryResetKey(null)
      onCountryDeselected?.()
      return null
    }

    const sourceFeatureId = feature.properties?.sourceId
    const entityId =
      typeof feature.properties?.entityId === 'string' ? feature.properties.entityId : null
    const sourceName = String(feature.properties?.name ?? feature.properties?.sourceName ?? '')
    if (
      (typeof sourceFeatureId !== 'string' && typeof sourceFeatureId !== 'number') ||
      !sourceName
    ) {
      return null
    }

    const sourceKey = normalizeSourceFeatureId(sourceFeatureId)
    const entity = entityId ? getEntityById(entityId) : undefined
    const alpha2 =
      entity?.kind === 'territory'
        ? (entity.flagAlpha2 ?? getEntityById(entity.sovereignEntityId ?? '')?.alpha2)
        : (entity?.alpha2 ?? alpha2BySourceId.get(sourceKey))
    const localizedCountryName = alpha2
      ? new Intl.DisplayNames([language], { type: 'region' }).of(alpha2)
      : undefined
    const frenchCountryName = entityId
      ? getEntityDisplayName(entityId)
      : frenchCountryNameBySourceId.get(sourceKey)
    const territoryName =
      language === 'fr'
        ? (frenchCountryName ?? localizedCountryName ?? sourceName)
        : (localizedCountryName ?? frenchCountryName ?? sourceName)
    const accepted = onCountrySelected?.(sourceFeatureId, territoryName, entityId)
    if (accepted === false) return territoryName

    clearMapProximityFeedback()
    setClickMarker(null)
    setHoveredCountry(null)
    updateInteractionState({
      selectedEntityIds: entityId ? [entityId] : [],
      selectedSourceFeatureId: entityId ? null : sourceFeatureId,
      searchIsOpen: false,
      searchQuery: concealMapSelectionName ? '' : territoryName,
      selectionSource: 'map'
    })
    setSelectionBoundaryResetKey(interactionResetKey)
    return territoryName
  }

  const openPhysicalFeatureDetails = (marker: PhysicalMapMarker): void => {
    if (selectedPhysicalFeature?.marker.id === marker.id) {
      setSelectedPhysicalFeature(null)
      return
    }

    const map = mapInstance
    const point = map?.project([marker.longitude, marker.latitude])
    const canvas = map?.getCanvas()
    const territoryName = selectCountryAtCoordinates(marker.longitude, marker.latitude)
    setSelectedMarineFeature(null)
    setSelectedPhysicalFeature({
      marker,
      territoryName,
      popupSide: point && canvas && point.x > canvas.clientWidth - 310 ? 'left' : 'right',
      popupVertical:
        point && canvas && point.y < 105
          ? 'top'
          : point && canvas && point.y > canvas.clientHeight - 105
            ? 'bottom'
            : 'center'
    })
  }

  const enablePerspectiveCorrection = (): void => {
    const selectedFromComparator = comparisonSelectedCountries.flatMap((country) => {
      const feature = searchableCountries.find((candidate) => candidate.alpha2 === country.alpha2)
      if (!feature) return []
      const details = getExplorationDetails(
        feature.sourceFeatureId,
        feature.displayName,
        feature.entityId
      )
      return [
        {
          id: feature.entityId ?? `source:${normalizeSourceFeatureId(feature.sourceFeatureId)}`,
          geometry: feature.geometry,
          name: feature.displayName,
          sourceFeatureId: feature.sourceFeatureId,
          entityId: feature.entityId,
          areaKm2: details.metrics?.areaKm2 ?? null
        }
      ]
    })
    const selectedCountries = mergePerspectiveSelections(
      perspectiveEntrySelection,
      selectedFromComparator
    )
    setPerspectiveSelection(selectedCountries)
    setPerspectiveCorrectionEnabled(true)
  }

  const resetPerspectiveCorrection = (): void => {
    perspectiveDragRef.current = null
    perspectiveSelectionBoxRef.current = null
    setPerspectiveDrag(null)
    setPerspectiveSelectionBox(null)
    setPerspectiveSelection([])
    setPerspectiveOverlap(null)
    setPerspectiveAdjusting(false)
    setPerspectiveCorrectionEnabled(false)
  }

  const toggleMapProjection = (): void => {
    if (cameraOrbitMode) {
      toggleCameraOrbitMode()
      if (globeMode) onToggleGlobeMode()
    } else {
      if (!globeMode) resetPerspectiveCorrection()
      onToggleGlobeMode()
    }
  }
  useKeyboardShortcut('map.toggleGlobe', toggleMapProjection)

  const handlePerspectiveMouseDown = (event: MapLayerMouseEvent): void => {
    if (!perspectiveCorrectionEnabled || !mapInstance || globeMode) return
    if (event.originalEvent.button !== 0) return

    const feature = mapInstance
      .queryRenderedFeatures(event.point, {
        layers: countryFillLayerIds.filter((layerId) => mapInstance.getLayer(layerId))
      })
      .find((candidate) => isCountryFillFeature(candidate as InteractiveCountryFeature))
    const selectedFeature = feature
      ? toPerspectiveSelection(feature as InteractiveCountryFeature)
      : null
    const additive = event.originalEvent.metaKey || event.originalEvent.ctrlKey
    const pointerBounds = mapInstance.getCanvasContainer().getBoundingClientRect()
    const pointer = {
      x: event.originalEvent.clientX - pointerBounds.left,
      y: event.originalEvent.clientY - pointerBounds.top
    }
    if (additive || !selectedFeature) {
      event.originalEvent.preventDefault()
      event.originalEvent.stopPropagation()
      const box: PerspectiveSelectionBox = {
        start: pointer,
        pointer,
        additive,
        clickedFeature: selectedFeature
      }
      perspectiveSelectionBoxRef.current = box
      setPerspectiveSelectionBox(box)
      setPerspectiveAdjusting(true)
      return
    }

    const selected = perspectiveSelection.some((member) => member.id === selectedFeature.id)
      ? perspectiveSelection
      : [selectedFeature]
    const group = getPerspectiveSelectionGroup(selected, selectedFeature.id)
    const areaKm2 = group.every((member) => member.areaKm2 !== null)
      ? group.reduce((total, member) => total + (member.areaKm2 ?? 0), 0)
      : null
    const groupName = group.map((member) => member.name).join(' · ')

    const next: PerspectiveDrag = {
      members: group,
      originLatitude: mapInstance.unproject([pointer.x, pointer.y]).lat,
      startPointer: pointer,
      pointer,
      name: group.length > 1 ? groupName : selectedFeature.name,
      areaKm2
    }

    event.originalEvent.preventDefault()
    setPerspectiveSelection(selected)
    perspectiveDragRef.current = next
    setPerspectiveOverlap(null)
    setPerspectiveDrag(next)
    setPerspectiveAdjusting(true)
  }

  const handleDrawingPointerDown = (event: ReactPointerEvent<SVGSVGElement>): void => {
    if (!mapInstance || !drawingTool || drawingTool === 'pan' || !onDrawingStrokesChange) return
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    const bounds = event.currentTarget.getBoundingClientRect()
    const screenPoint: [number, number] = [event.clientX - bounds.left, event.clientY - bounds.top]
    if (drawingTool === 'erase') {
      let nearestStrokeIndex = -1
      let nearestDistance = Number.POSITIVE_INFINITY
      for (let strokeIndex = 0; strokeIndex < drawingStrokes.length; strokeIndex += 1) {
        const stroke = drawingStrokes[strokeIndex]
        for (const coordinate of stroke) {
          const point = mapInstance.project(coordinate)
          const distance = Math.hypot(point.x - screenPoint[0], point.y - screenPoint[1])
          if (distance < nearestDistance) {
            nearestStrokeIndex = strokeIndex
            nearestDistance = distance
          }
        }
      }
      if (nearestStrokeIndex >= 0 && nearestDistance < 26) {
        onDrawingStrokesChange(drawingStrokes.filter((_, index) => index !== nearestStrokeIndex))
      }
      return
    }

    const location = mapInstance.unproject(screenPoint)
    drawingPointerActiveRef.current = true
    onDrawingStrokesChange([...drawingStrokes, [[location.lng, location.lat]]])
  }

  const handleDrawingPointerMove = (event: ReactPointerEvent<SVGSVGElement>): void => {
    if (!drawingPointerActiveRef.current || !mapInstance || !onDrawingStrokesChange) return
    event.preventDefault()
    event.stopPropagation()
    const bounds = event.currentTarget.getBoundingClientRect()
    const screenPoint: [number, number] = [event.clientX - bounds.left, event.clientY - bounds.top]
    const strokes = drawingStrokes
    const activeStroke = strokes[strokes.length - 1]
    const lastCoordinate = activeStroke?.[activeStroke.length - 1]
    if (!lastCoordinate) return
    const lastPoint = mapInstance.project(lastCoordinate)
    if (Math.hypot(lastPoint.x - screenPoint[0], lastPoint.y - screenPoint[1]) < 2.5) return
    const location = mapInstance.unproject(screenPoint)
    onDrawingStrokesChange([
      ...strokes.slice(0, -1),
      [...activeStroke, [location.lng, location.lat]]
    ])
  }

  const handleDrawingPointerUp = (event: ReactPointerEvent<SVGSVGElement>): void => {
    drawingPointerActiveRef.current = false
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const updateOpacityMaskHandlePreview = (clientX: number, clientY: number): void => {
    const drag = opacityMaskHandleDragRef.current
    if (!drag || !mapInstance) return
    const canvasBounds = mapInstance.getCanvasContainer().getBoundingClientRect()
    const location = mapInstance.unproject([
      clientX - canvasBounds.left,
      clientY - canvasBounds.top
    ])
    const patch = getOpacityMaskHandlePatch(drag.mask, drag.handle, [location.lng, location.lat])
    if (!patch) return

    drag.patch = patch
    const currentPreview = opacityMaskPreviewRef.current
    const frame = currentPreview?.frame ?? null
    opacityMaskPreviewRef.current = {
      maskId: drag.mask.id,
      patch,
      frame
    }
    if (frame === null) {
      const scheduledFrame = window.requestAnimationFrame(() => {
        const currentPreview = opacityMaskPreviewRef.current
        if (!currentPreview) return
        opacityMaskPreviewRef.current = { ...currentPreview, frame: null }
        setOpacityMaskPreview({ maskId: currentPreview.maskId, patch: currentPreview.patch })
      })
      const previewWithFrame = opacityMaskPreviewRef.current
      if (previewWithFrame) {
        opacityMaskPreviewRef.current = { ...previewWithFrame, frame: scheduledFrame }
      }
    }
  }

  const handleOpacityMaskHandlePointerDown = (
    mask: MapOpacityMask,
    handle: ReturnType<typeof getOpacityMaskHandles>[number],
    event: ReactPointerEvent<HTMLButtonElement>
  ): void => {
    if (event.button !== 0 || !mapInstance) return
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    opacityMaskHandleDragRef.current = { mask, handle, pointerId: event.pointerId, patch: {} }
    opacityMaskPreviewRef.current = { maskId: mask.id, patch: {}, frame: null }
    setOpacityMaskPreview({ maskId: mask.id, patch: {} })
    setDraggedOpacityMaskId(mask.id)
  }

  const handleOpacityMaskHandlePointerMove = (
    event: ReactPointerEvent<HTMLButtonElement>
  ): void => {
    const drag = opacityMaskHandleDragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    event.preventDefault()
    event.stopPropagation()
    updateOpacityMaskHandlePreview(event.clientX, event.clientY)
  }

  const finishOpacityMaskHandleDrag = (event: ReactPointerEvent<HTMLButtonElement>): void => {
    const drag = opacityMaskHandleDragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    event.preventDefault()
    event.stopPropagation()
    updateOpacityMaskHandlePreview(event.clientX, event.clientY)

    const finalDrag = opacityMaskHandleDragRef.current
    const frame = opacityMaskPreviewRef.current?.frame
    if (frame !== null && frame !== undefined) window.cancelAnimationFrame(frame)
    opacityMaskPreviewRef.current = null
    opacityMaskHandleDragRef.current = null
    setOpacityMaskPreview(null)
    setDraggedOpacityMaskId(null)
    if (finalDrag && Object.keys(finalDrag.patch).length > 0) {
      onOpacityMaskGeometryChange?.(finalDrag.mask.id, finalDrag.patch)
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const handleCountryClick = (event: MapLayerMouseEvent): void => {
    if (perspectiveCorrectionEnabled) return
    if (opacityMaskPlacement) {
      const selectedMaskFeature = mapInstance
        ? getCountryFeatureAtPoint(mapInstance, event.point, event.features)
        : event.features?.find(isCountryFillFeature)
      const sourceFeatureId = selectedMaskFeature?.properties?.sourceId
      const supportsMultiSelection =
        opacityMaskPlacementKind === 'country' || opacityMaskPlacementKind === 'continent'
      const multiSelection =
        supportsMultiSelection &&
        (opacityMaskMultiSelectionActive ||
          event.originalEvent.metaKey ||
          event.originalEvent.ctrlKey)
      if (multiSelection) setOpacityMaskMultiSelectionActive(true)
      onOpacityMaskPlace?.(
        [event.lngLat.lng, event.lngLat.lat],
        typeof sourceFeatureId === 'string' || typeof sourceFeatureId === 'number'
          ? sourceFeatureId
          : undefined,
        multiSelection
      )
      setSelectedPhysicalFeature(null)
      setSelectedMarineFeature(null)
      return
    }
    const isComparisonClick = event.originalEvent.metaKey || event.originalEvent.ctrlKey
    const riverFeature = event.features?.find((candidate) =>
      candidate.layer.id.startsWith('physical-rivers-')
    )
    const keyboardFeature = keyboardSelectionActiveRef.current
      ? keyboardPreselectionFeatureRef.current
      : null
    if (!keyboardFeature && riverFeature && !isComparisonClick) {
      const properties = riverFeature.properties as unknown as PhysicalPointFeature
      const name =
        language === 'fr'
          ? properties.name
          : language === 'es'
            ? properties.nameEs
            : properties.nameEn
      if (name) {
        openPhysicalFeatureDetails({
          id: `river:${properties.name.toLocaleLowerCase()}`,
          longitude: event.lngLat.lng,
          latitude: event.lngLat.lat,
          kind: 'river',
          name,
          nameEn: properties.nameEn,
          nameEs: properties.nameEs,
          rank: typeof properties.rank === 'number' ? properties.rank : 1
        })
        return
      }
    }

    setSelectedPhysicalFeature(null)
    setSelectedMarineFeature(null)
    const feature =
      keyboardFeature ??
      (mapInstance
        ? getCountryFeatureAtPoint(mapInstance, event.point, event.features)
        : event.features?.find(isCountryFillFeature))
    clearKeyboardPreselection()
    setHoveredCountry(null)
    if (!feature) {
      showMapProximityFeedback(event.lngLat.lng, event.lngLat.lat)
      setHoveredCountry(null)
      setClickMarker(null)
      setSelectionBoundaryResetKey(null)
      updateInteractionState({
        selectedEntityIds: [],
        selectedSourceFeatureId: null,
        searchIsOpen: false,
        searchQuery: '',
        selectionSource: null
      })
      onCountryDeselected?.()
      return
    }

    const name = feature.properties?.name
    const sourceFeatureId = feature.properties?.sourceId
    const entityId =
      typeof feature.properties?.entityId === 'string' ? feature.properties.entityId : null

    if (quizCountriesOnly) {
      const isInQuestionPool = entityId
        ? quizSelectableEntityIds.length === 0 || quizSelectableEntityIds.includes(entityId)
        : isQuizSelectableCountryFeature(feature) && quizSelectableEntityIds.length === 0
      if (!isInQuestionPool) return
    }

    if ((typeof sourceFeatureId !== 'string' && typeof sourceFeatureId !== 'number') || !name) {
      return
    }

    const displayName = entityId
      ? (getEntityDisplayName(entityId) ?? String(name))
      : (frenchCountryNameBySourceId.get(normalizeSourceFeatureId(sourceFeatureId)) ?? String(name))

    if (territorySelectionMode) {
      const accepted = onCountrySelected?.(sourceFeatureId, displayName, entityId)
      if (accepted !== false) {
        clearMapProximityFeedback()
        updateInteractionState({
          selectedEntityIds: [],
          selectedSourceFeatureId: null,
          searchIsOpen: false,
          searchQuery: '',
          selectionSource: null
        })
      }
      return
    }

    if (onCompareCountries && isComparisonClick) {
      const perspectiveFeature: PerspectiveSelection = {
        id: entityId ?? `source:${normalizeSourceFeatureId(sourceFeatureId)}`,
        geometry: feature.geometry,
        name: displayName,
        sourceFeatureId,
        entityId,
        areaKm2:
          getExplorationDetails(sourceFeatureId, String(name), entityId).metrics?.areaKm2 ?? null
      }
      setPerspectiveEntrySelection((current) =>
        togglePerspectiveSelection(current, perspectiveFeature)
      )
    }

    if (onCompareCountries && isComparisonClick) {
      const clickedEntity = entityId ? getEntityById(entityId) : undefined
      const alpha2 =
        clickedEntity?.kind === 'country'
          ? clickedEntity.alpha2
          : clickedEntity
            ? undefined
            : alpha2BySourceId.get(normalizeSourceFeatureId(sourceFeatureId))
      const canCompare = alpha2 && countryCatalog.some((country) => country.alpha2 === alpha2)
      if (canCompare) {
        const nextSelection: ComparisonMapSelection = {
          alpha2,
          sourceFeatureId,
          entityId,
          name: displayName
        }
        const alreadySelected = comparisonSelectedCountries.some(
          (country) => country.alpha2 === alpha2
        )
        const nextCountries = alreadySelected
          ? comparisonSelectedCountries.filter((country) => country.alpha2 !== alpha2)
          : [...comparisonSelectedCountries, nextSelection]
        if (isComparisonSelectionControlled) {
          onComparisonSelectionChange?.(nextCountries.map((country) => country.alpha2))
        } else {
          setInternalComparisonSelectedCountries(nextCountries)
        }
        setSelectionBoundaryResetKey(interactionResetKey)
        return
      }
    }

    const accepted = onCountrySelected?.(sourceFeatureId, displayName, entityId)
    if (accepted === false) {
      if (showWrongAnswerFeedback) {
        wrongAnswerIdRef.current += 1
        setWrongAnswerTarget({
          sourceFeatureId,
          entityId,
          id: wrongAnswerIdRef.current,
          interactionResetKey
        })
      }
      showMapProximityFeedback(
        event.lngLat.lng,
        event.lngLat.lat,
        mapProximityAttempts + 1,
        sourceFeatureId,
        entityId
      )
      return
    }
    if (accepted === true) {
      setWrongAnswerTarget(null)
      if (showSelectionFeedback) {
        showMapProximityFeedback(
          event.lngLat.lng,
          event.lngLat.lat,
          mapProximityAttempts + 1,
          sourceFeatureId,
          entityId
        )
      } else {
        clearMapProximityFeedback()
      }
    }

    updateInteractionState({
      selectedEntityIds: entityId ? [entityId] : [],
      selectedSourceFeatureId: entityId ? null : sourceFeatureId,
      searchIsOpen: false,
      searchQuery: concealMapSelectionName ? '' : displayName,
      selectionSource: 'map'
    })
    if (showSelectionFeedback && !showBorders) {
      clickMarkerIdRef.current += 1
      setClickMarker({
        longitude: event.lngLat.lng,
        latitude: event.lngLat.lat,
        id: clickMarkerIdRef.current,
        interactionResetKey
      })
      setSelectionBoundaryResetKey(interactionResetKey)
    }
  }

  const clearMarineBoundaryHover = useCallback((): void => {
    marineHoverNameRef.current = null
    if (marineHoverTimeoutRef.current !== null) {
      window.clearTimeout(marineHoverTimeoutRef.current)
      marineHoverTimeoutRef.current = null
    }
    if (marineAnimationFrameRef.current !== null) {
      window.cancelAnimationFrame(marineAnimationFrameRef.current)
      marineAnimationFrameRef.current = null
    }
    setMarineBoundaryLines((current) =>
      current.features.length ? { type: 'FeatureCollection', features: [] } : current
    )
  }, [])

  const handleMarineLabelClick = (
    point: MapLibrePoint,
    longitude: number,
    latitude: number
  ): boolean => {
    if (!showMarineLabels || !mapInstance?.getLayer('marine-place-labels')) return false
    const feature = mapInstance.queryRenderedFeatures(point, {
      layers: ['marine-place-labels']
    })[0]
    const marineId = String(feature?.properties?.marineId ?? '')
    const geometry = marineId ? marineGeometryById.get(marineId) : null
    const marineRegion = marineId ? marineRegionById.get(marineId) : null
    if (!marineId || !geometry || !marineRegion) {
      setSelectedMarineBoundaryLines({ type: 'FeatureCollection', features: [] })
      return false
    }
    setSelectedMarineBoundaryLines(createMarineBoundaryAtProgress(geometry, marineId, 1))
    setSelectedPhysicalFeature(null)
    const canvas = mapInstance?.getCanvas()
    setSelectedMarineFeature({
      marineId,
      name: String(feature.properties?.name ?? marineRegion.properties.nameFr),
      kind: marineRegion.properties.kind === 'ocean' ? 'ocean' : 'sea',
      longitude,
      latitude,
      facts: getMarineWaterFacts(marineRegion.properties.nameFr, geometry),
      popupSide: canvas && point.x > canvas.clientWidth - 330 ? 'left' : 'right',
      popupVertical:
        point.y < 115 ? 'top' : canvas && point.y > canvas.clientHeight - 115 ? 'bottom' : 'center'
    })
    return true
  }

  const handleMarineLabelHover = (point: MapLibrePoint): void => {
    if (!showMarineLabels || !mapInstance?.getLayer('marine-place-labels')) {
      if (marineHoverNameRef.current) clearMarineBoundaryHover()
      return
    }

    const feature = mapInstance.queryRenderedFeatures(point, {
      layers: ['marine-place-labels']
    })[0]
    const marineId = String(feature?.properties?.marineId ?? '')
    if (!marineId) {
      if (marineHoverNameRef.current) clearMarineBoundaryHover()
      return
    }
    if (marineHoverNameRef.current === marineId) return

    clearMarineBoundaryHover()
    marineHoverNameRef.current = marineId
    marineHoverTimeoutRef.current = window.setTimeout(() => {
      marineHoverTimeoutRef.current = null
      if (marineHoverNameRef.current !== marineId) return
      const geometry = marineGeometryById.get(marineId)
      if (!geometry) return

      const startedAt = performance.now()
      let lastRenderedAt = startedAt - 34
      const animate = (now: number): void => {
        if (marineHoverNameRef.current !== marineId) return
        const progress = Math.min((now - startedAt) / 1500, 1)
        if (now - lastRenderedAt >= 1000 / 30 || progress === 1) {
          lastRenderedAt = now
          setMarineBoundaryLines(createMarineBoundaryAtProgress(geometry, marineId, progress))
        }
        if (progress < 1) marineAnimationFrameRef.current = window.requestAnimationFrame(animate)
        else marineAnimationFrameRef.current = null
      }
      marineAnimationFrameRef.current = window.requestAnimationFrame(animate)
    }, 500)
  }

  const toggleMeasurementTool = useCallback((): void => {
    setMeasurementActive((active) => {
      const next = !active
      if (next && mapInstance && magnifierPointerRef.current) {
        const point = magnifierPointerRef.current
        const coordinate = mapInstance.unproject([point.x, point.y])
        updateMeasurementCursor([coordinate.lng, coordinate.lat], point)
      }
      return next
    })
  }, [mapInstance, updateMeasurementCursor])
  useKeyboardShortcut('map.toggleMeasurement', toggleMeasurementTool, measurementToolAvailable)

  const handleMeasurementClick = (event: MapLayerMouseEvent): void => {
    if (!isMeasurementActive || !mapInstance) return
    if (measurementRangeGestureHandledRef.current) {
      measurementRangeGestureHandledRef.current = false
      return
    }
    if (measurementBoxDidMoveRef.current) {
      measurementBoxDidMoveRef.current = false
      return
    }
    if (measurementDragDidMoveRef.current) {
      measurementDragDidMoveRef.current = false
      measurementDragRef.current = null
      return
    }
    const screenPoint = { x: event.point.x, y: event.point.y }
    const coordinate: GeographicCoordinate = [event.lngLat.lng, event.lngLat.lat]
    updateMeasurementCursor(coordinate, screenPoint)
    const firstPointScreen = measurementPoints[0] && mapInstance.project(measurementPoints[0])
    const snappedToFirstPoint =
      measurementPoints.length >= 3 &&
      Boolean(
        firstPointScreen &&
        Math.hypot(firstPointScreen.x - screenPoint.x, firstPointScreen.y - screenPoint.y) <= 16
      )
    let nearestPointIndex = -1
    let nearestPointDistance = Number.POSITIVE_INFINITY
    measurementPoints.forEach((point, index) => {
      const projected = mapInstance.project(point)
      const distance = Math.hypot(projected.x - screenPoint.x, projected.y - screenPoint.y)
      if (distance <= 16 && distance < nearestPointDistance) {
        nearestPointIndex = index
        nearestPointDistance = distance
      }
    })
    const hasNearestPoint = nearestPointIndex >= 0
    const nativeEvent = event.originalEvent
    const rangeGesture = isMeasurementRangeSelectionGesture(
      nativeEvent.ctrlKey,
      nativeEvent.altKey,
      measurementRangeSelectHeldRef.current
    )
    const rangeSelect = hasNearestPoint && rangeGesture
    const clickIntent = getMeasurementClickIntent(
      measurementPoints.length,
      measurementClosed,
      measurementPointSelectHeldRef.current || nativeEvent.altKey,
      snappedToFirstPoint
    )

    if (rangeSelect) {
      const index = nearestPointIndex
      setSelectedMeasurementPoints((current) =>
        getMeasurementRangeSelection(current, measurementLastSelectedIndexRef.current, index)
      )
      measurementLastSelectedIndexRef.current = index
      return
    }
    if (rangeGesture) return

    if (clickIntent === 'select-point') {
      if (hasNearestPoint) {
        const index = nearestPointIndex
        const addToSelection = measurementPointSelectHeldRef.current || nativeEvent.altKey
        setSelectedMeasurementPoints((current) => {
          const next = selectMeasurementPoint(current, index, addToSelection)
          measurementLastSelectedIndexRef.current = next.includes(index)
            ? index
            : (next.at(-1) ?? null)
          return next
        })
      }
      return
    }

    if (clickIntent === 'close-polygon') {
      setMeasurementClosed(true)
      setMeasurementCursor(measurementPoints[0])
      setMeasurementSnapActive(false)
      setSelectedMeasurementPoints([])
      measurementLastSelectedIndexRef.current = null
      return
    }
    if (hasNearestPoint) {
      setSelectedMeasurementPoints([nearestPointIndex])
      measurementLastSelectedIndexRef.current = nearestPointIndex
      return
    }
    const segmentInsertion = findMeasurementSegmentInsertion(
      measurementPoints.map((point) => {
        const projected = mapInstance.project(point)
        return { x: projected.x, y: projected.y }
      }),
      screenPoint,
      measurementClosed
    )
    if (segmentInsertion) {
      const coordinate = mapInstance.unproject([segmentInsertion.point.x, segmentInsertion.point.y])
      const insertedPoint: GeographicCoordinate = [coordinate.lng, coordinate.lat]
      const insertionIndex = segmentInsertion.insertionIndex
      setMeasurementPoints((current) => [
        ...current.slice(0, insertionIndex),
        insertedPoint,
        ...current.slice(insertionIndex)
      ])
      setSelectedMeasurementPoints([insertionIndex])
      measurementLastSelectedIndexRef.current = insertionIndex
      return
    }
    if (clickIntent === 'ignore') return
    setMeasurementPoints((current) => appendMeasurementPoint(current, coordinate))
    setSelectedMeasurementPoints([])
    measurementLastSelectedIndexRef.current = null
  }

  const handleMeasurementMouseDown = (event: MapLayerMouseEvent): void => {
    if (!mapInstance) return
    if (perspectiveCorrectionEnabled && !globeMode) {
      handlePerspectiveMouseDown(event)
      return
    }
    if (!isMeasurementActive) return
    const rangeGesture = isMeasurementRangeSelectionGesture(
      event.originalEvent.ctrlKey,
      event.originalEvent.altKey,
      measurementRangeSelectHeldRef.current
    )
    if (event.originalEvent.button !== 0 && !(rangeGesture && event.originalEvent.button === 2))
      return
    if (rangeGesture) {
      if (event.originalEvent.button === 2) event.originalEvent.preventDefault()
      let nearestPointIndex = -1
      let nearestPointDistance = Number.POSITIVE_INFINITY
      measurementPoints.forEach((coordinate, index) => {
        const point = mapInstance.project(coordinate)
        const distance = Math.hypot(point.x - event.point.x, point.y - event.point.y)
        if (distance <= 16 && distance < nearestPointDistance) {
          nearestPointIndex = index
          nearestPointDistance = distance
        }
      })
      if (nearestPointIndex >= 0) {
        event.originalEvent.preventDefault()
        event.originalEvent.stopPropagation()
        const targetIndex = nearestPointIndex
        setSelectedMeasurementPoints((current) =>
          getMeasurementRangeSelection(
            current,
            measurementLastSelectedIndexRef.current,
            targetIndex
          )
        )
        measurementLastSelectedIndexRef.current = targetIndex
        measurementRangeGestureHandledRef.current = true
        window.setTimeout(() => {
          measurementRangeGestureHandledRef.current = false
        }, 0)
        return
      }
      return
    }
    if (measurementBoxSelectHeldRef.current) {
      event.originalEvent.preventDefault()
      event.originalEvent.stopPropagation()
      const point = { x: event.point.x, y: event.point.y }
      measurementBoxDragRef.current = {
        startClientX: event.originalEvent.clientX,
        startClientY: event.originalEvent.clientY,
        startPoint: point,
        currentPoint: point,
        moved: false
      }
      measurementBoxDidMoveRef.current = false
      setMeasurementBoxScreenRect({ left: point.x, top: point.y, right: point.x, bottom: point.y })
      setMeasurementBoxSelectActive(true)
      return
    }
    const selected = new Set(selectedMeasurementPoints)
    if (
      selected.size === 0 ||
      event.originalEvent.altKey ||
      measurementPointSelectHeldRef.current ||
      measurementRangeSelectHeldRef.current
    )
      return
    const clicked = measurementPoints
      .map((coordinate, index) => ({ index, screen: mapInstance.project(coordinate) }))
      .filter(
        ({ index, screen }) =>
          selected.has(index) &&
          Math.hypot(screen.x - event.point.x, screen.y - event.point.y) <= 16
      )
      .sort(
        (first, second) =>
          Math.hypot(first.screen.x - event.point.x, first.screen.y - event.point.y) -
          Math.hypot(second.screen.x - event.point.x, second.screen.y - event.point.y)
      )[0]
    if (!clicked) return
    event.originalEvent.preventDefault()
    event.originalEvent.stopPropagation()
    measurementDragRef.current = {
      startClientX: event.originalEvent.clientX,
      startClientY: event.originalEvent.clientY,
      points: [...selected].map((index) => ({
        index,
        screen: mapInstance.project(measurementPoints[index])
      })),
      moved: false
    }
    measurementDragDidMoveRef.current = false
    setMeasurementPointerDragActive(true)
  }

  useEffect(() => {
    if (!measurementPointerDragActive || !mapInstance) return
    const move = (event: PointerEvent): void => {
      const drag = measurementDragRef.current
      const canvas = mapInstance.getCanvas().getBoundingClientRect()
      if (!drag) return
      const deltaX = event.clientX - drag.startClientX
      const deltaY = event.clientY - drag.startClientY
      if (Math.hypot(deltaX, deltaY) > 2) drag.moved = true
      if (drag.moved) measurementDragDidMoveRef.current = true
      if (!drag.moved) return
      const moved = new globalThis.Map<number, GeographicCoordinate>()
      for (const point of drag.points) {
        const location = mapInstance.unproject([point.screen.x + deltaX, point.screen.y + deltaY])
        moved.set(point.index, [location.lng, location.lat])
      }
      setMeasurementPoints((current) =>
        current.map((coordinate, index) => moved.get(index) ?? coordinate)
      )
      const cursor = mapInstance.unproject([
        event.clientX - canvas.left,
        event.clientY - canvas.top
      ])
      setMeasurementCursor([cursor.lng, cursor.lat])
    }
    const finish = (): void => {
      measurementDragRef.current = null
      setMeasurementPointerDragActive(false)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish, { once: true })
    window.addEventListener('pointercancel', finish, { once: true })
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
    }
  }, [mapInstance, measurementPointerDragActive])

  useEffect(() => {
    if (!measurementBoxSelectActive || !mapInstance) return
    const move = (event: PointerEvent): void => {
      const drag = measurementBoxDragRef.current
      if (!drag) return
      const canvas = mapInstance.getCanvas().getBoundingClientRect()
      const currentPoint = { x: event.clientX - canvas.left, y: event.clientY - canvas.top }
      drag.currentPoint = currentPoint
      if (Math.hypot(event.clientX - drag.startClientX, event.clientY - drag.startClientY) > 3) {
        drag.moved = true
        measurementBoxDidMoveRef.current = true
      }
      setMeasurementBoxScreenRect({
        left: Math.min(drag.startPoint.x, currentPoint.x),
        top: Math.min(drag.startPoint.y, currentPoint.y),
        right: Math.max(drag.startPoint.x, currentPoint.x),
        bottom: Math.max(drag.startPoint.y, currentPoint.y)
      })
    }
    const finish = (): void => {
      const drag = measurementBoxDragRef.current
      if (drag?.moved) {
        const left = Math.min(drag.startPoint.x, drag.currentPoint.x)
        const right = Math.max(drag.startPoint.x, drag.currentPoint.x)
        const top = Math.min(drag.startPoint.y, drag.currentPoint.y)
        const bottom = Math.max(drag.startPoint.y, drag.currentPoint.y)
        const selected = getMeasurementPointIndexesInRect(
          measurementPoints.map((point) => {
            const screenPoint = mapInstance.project(point)
            return { x: screenPoint.x, y: screenPoint.y }
          }),
          { left, top, right, bottom }
        )
        setSelectedMeasurementPoints(selected)
        measurementLastSelectedIndexRef.current = selected.at(-1) ?? null
      }
      measurementBoxDragRef.current = null
      setMeasurementBoxScreenRect(null)
      setMeasurementBoxSelectActive(false)
      window.setTimeout(() => {
        measurementBoxDidMoveRef.current = false
      }, 0)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish, { once: true })
    window.addEventListener('pointercancel', finish, { once: true })
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
    }
  }, [mapInstance, measurementBoxSelectActive, measurementPoints])

  const deleteSelectedMeasurementPoints = useCallback(
    (event: KeyboardEvent): void => {
      const target = event.target
      if (
        target instanceof HTMLElement &&
        target.closest('input, textarea, select, [contenteditable="true"]')
      )
        return
      if (!isMeasurementActive || selectedMeasurementPoints.length === 0) return
      event.preventDefault()
      const selected = new Set(selectedMeasurementPoints)
      setMeasurementPoints((current) => current.filter((_, index) => !selected.has(index)))
      setSelectedMeasurementPoints([])
      measurementLastSelectedIndexRef.current = null
      setMeasurementClosed((closed) => closed && measurementPoints.length - selected.size >= 3)
    },
    [
      isMeasurementActive,
      measurementPoints.length,
      selectedMeasurementPoints,
      setMeasurementPoints,
      setSelectedMeasurementPoints,
      setMeasurementClosed
    ]
  )
  useKeyboardShortcut(
    'map.measurement.deleteSelection',
    deleteSelectedMeasurementPoints,
    isMeasurementActive && selectedMeasurementPoints.length > 0
  )

  const handleWorldMapMouseMove = (event: MapLayerMouseEvent): void => {
    if (mapMagnifierRef.current) return
    if (isMeasurementActive) {
      updateMeasurementCursor([event.lngLat.lng, event.lngLat.lat], {
        x: event.point.x,
        y: event.point.y
      })
    }
    handleMarineLabelHover(event.point)
    magnifierPointerRef.current = { x: event.point.x, y: event.point.y }
    handleCountryHover(event)
  }

  const handleWorldMapClick = (event: MapLayerMouseEvent): void => {
    if (marineQuizActive && onMarineQuizClick && !mapMagnifierRef.current) {
      onMarineQuizClick(
        findSimpleMarineQuizRegion(marineRegions, event.lngLat.lng, event.lngLat.lat)
      )
      return
    }
    if (!isMeasurementActive && !mapMagnifierRef.current) {
      const marineLabelClicked = handleMarineLabelClick(
        event.point,
        event.lngLat.lng,
        event.lngLat.lat
      )
      if (marineLabelClicked) return
    }
    const active = mapMagnifierRef.current
    if (!active || !mapInstance) {
      if (isMeasurementActive) {
        handleMeasurementClick(event)
        return
      }
      handleCountryClick(event)
      return
    }
    const targetPoint = active.position
    const center = mapInstance.unproject([targetPoint.x, targetPoint.y])
    const preselectedFeature = keyboardPreselectionFeatureRef.current
    const feature = preselectedFeature ?? getCountryFeatureAtPoint(mapInstance, targetPoint)
    if (preselectedFeature) keyboardSelectionActiveRef.current = true
    const magnifierEvent = Object.create(event) as MapLayerMouseEvent
    Object.assign(magnifierEvent, {
      point: new MapLibrePoint(targetPoint.x, targetPoint.y),
      lngLat: center,
      features: feature ? [feature] : []
    })
    if (isMeasurementActive) handleMeasurementClick(magnifierEvent)
    else handleCountryClick(magnifierEvent)
  }

  useEffect(() => {
    if (!mapInstance) return
    const canvas = mapInstance.getCanvas()
    const lockPointerUnderCurrentCursor = (event: PointerEvent): void => {
      const active = mapMagnifierRef.current
      if (!active || event.button !== 0 || document.pointerLockElement === canvas) return
      const canvasBounds = canvas.getBoundingClientRect()
      const pointer = {
        x: event.clientX - canvasBounds.left,
        y: event.clientY - canvasBounds.top
      }
      if (
        pointer.x < 0 ||
        pointer.y < 0 ||
        pointer.x > canvas.clientWidth ||
        pointer.y > canvas.clientHeight
      ) {
        return
      }
      const center = mapInstance.unproject([pointer.x, pointer.y])
      const next = {
        ...active,
        position: pointer,
        center: [center.lng, center.lat] as [number, number]
      }
      magnifierPointerRef.current = pointer
      const pendingPan = magnifierPanRef.current
      if (pendingPan.frame !== null) window.cancelAnimationFrame(pendingPan.frame)
      pendingPan.x = 0
      pendingPan.y = 0
      pendingPan.frame = null
      setActiveMapMagnifier(next)
      try {
        const request = canvas.requestPointerLock()
        if (request instanceof Promise) void request.catch(() => undefined)
      } catch {
        // Keep the relative-movement fallback if pointer lock is denied.
      }
    }
    document.addEventListener('pointerdown', lockPointerUnderCurrentCursor, true)
    return () => document.removeEventListener('pointerdown', lockPointerUnderCurrentCursor, true)
  }, [mapInstance, setActiveMapMagnifier])

  useLayoutEffect(() => {
    countryClickHandlerRef.current = handleCountryClick
  })

  const worldMapClickHandlerRef = useRef<(event: MapLayerMouseEvent) => void>(() => undefined)
  const worldMapCanvasClickCleanupRef = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    worldMapClickHandlerRef.current = handleWorldMapClick
  })
  const setWorldMapRef = useCallback((reference: MapRef | null): void => {
    worldMapCanvasClickCleanupRef.current?.()
    worldMapCanvasClickCleanupRef.current = null
    mapRef.current = reference
    if (!reference) return

    const map = reference.getMap()
    const canvas = map.getCanvas()
    let pointerStart: { pointerId: number; x: number; y: number } | null = null
    const handlePointerDown = (event: PointerEvent): void => {
      pointerStart =
        event.button === 0
          ? { pointerId: event.pointerId, x: event.clientX, y: event.clientY }
          : null
    }
    const handlePointerUp = (originalEvent: PointerEvent): void => {
      const start = pointerStart
      pointerStart = null
      if (
        !isPrimaryMapClick(start, {
          pointerId: originalEvent.pointerId,
          button: originalEvent.button,
          x: originalEvent.clientX,
          y: originalEvent.clientY
        })
      ) {
        return
      }
      const bounds = canvas.getBoundingClientRect()
      const point = new MapLibrePoint(
        originalEvent.clientX - bounds.left,
        originalEvent.clientY - bounds.top
      )
      if (
        point.x < 0 ||
        point.y < 0 ||
        point.x > canvas.clientWidth ||
        point.y > canvas.clientHeight
      ) {
        return
      }
      const coordinate = map.unproject(point)
      worldMapClickHandlerRef.current({
        type: 'click',
        target: map,
        point,
        lngLat: coordinate,
        originalEvent,
        features: map.queryRenderedFeatures(point),
        preventDefault: () => originalEvent.preventDefault(),
        stopPropagation: () => originalEvent.stopPropagation()
      } as unknown as MapLayerMouseEvent)
    }
    canvas.addEventListener('pointerdown', handlePointerDown)
    canvas.addEventListener('pointerup', handlePointerUp)
    worldMapCanvasClickCleanupRef.current = () => {
      canvas.removeEventListener('pointerdown', handlePointerDown)
      canvas.removeEventListener('pointerup', handlePointerUp)
    }
  }, [])
  useEffect(
    () => () => {
      worldMapCanvasClickCleanupRef.current?.()
      worldMapCanvasClickCleanupRef.current = null
    },
    []
  )

  const selectedFeatureExpressions: unknown[] = []
  if (selectedAlpha2SourceFeatureIds.length > 0) {
    selectedFeatureExpressions.push([
      'in',
      ['to-string', ['get', 'sourceId']],
      ['literal', selectedAlpha2SourceFeatureIds.map(String)]
    ])
  }
  if (selectedEntityIds.length > 0) {
    selectedFeatureExpressions.push(['in', ['get', 'entityId'], ['literal', selectedEntityIds]])
  } else if (selectedSourceFeatureId !== null) {
    selectedFeatureExpressions.push(['==', ['get', 'sourceId'], selectedSourceFeatureId])
  }
  for (const country of comparisonSelectedCountries) {
    selectedFeatureExpressions.push(
      country.entityId
        ? ['==', ['get', 'entityId'], country.entityId]
        : ['==', ['get', 'sourceId'], country.sourceFeatureId]
    )
  }
  if (quizTargetEntityIds.length > 0) {
    selectedFeatureExpressions.push(['in', ['get', 'entityId'], ['literal', quizTargetEntityIds]])
  } else if (quizTargetFeatureId !== null) {
    selectedFeatureExpressions.push([
      '==',
      ['to-number', ['get', 'sourceId']],
      Number(quizTargetFeatureId)
    ])
  }
  for (const featureId of quizTargetEntityIds.length > 0 ? [] : quizTargetFeatureIds) {
    selectedFeatureExpressions.push(['==', ['to-number', ['get', 'sourceId']], Number(featureId)])
  }
  if (selectedFeatureExpressions.length === 0) selectedFeatureExpressions.push(false)

  const quizChoiceFeatureExpressions = quizChoiceFeatureIds.map((featureId) => [
    '==',
    ['to-number', ['get', 'sourceId']],
    Number(featureId)
  ])

  const hoveredFeatureExpressions: unknown[] = []
  if (hoveredCountry?.entityId) {
    hoveredFeatureExpressions.push(['==', ['get', 'entityId'], hoveredCountry.entityId])
  } else if (hoveredCountry) {
    hoveredFeatureExpressions.push(['==', ['get', 'sourceId'], hoveredCountry.sourceFeatureId])
  }
  if (quizTargetEntityIds.length > 0) {
    hoveredFeatureExpressions.push(['in', ['get', 'entityId'], ['literal', quizTargetEntityIds]])
  } else if (quizTargetFeatureId !== null) {
    hoveredFeatureExpressions.push([
      '==',
      ['to-number', ['get', 'sourceId']],
      Number(quizTargetFeatureId)
    ])
  }
  for (const featureId of quizTargetEntityIds.length > 0 ? [] : quizTargetFeatureIds) {
    hoveredFeatureExpressions.push(['==', ['to-number', ['get', 'sourceId']], Number(featureId)])
  }
  if (hoveredFeatureExpressions.length === 0) hoveredFeatureExpressions.push(false)

  const selectedFeatureFilter = ['any', ...selectedFeatureExpressions] as unknown as NonNullable<
    FillLayerSpecification['filter']
  >
  const hasMapSelection =
    selectedAlpha2SourceFeatureIds.length > 0 ||
    selectedEntityIds.length > 0 ||
    selectedSourceFeatureId !== null ||
    comparisonSelectedCountries.length > 0
  const shouldShowSelectedBoundary = showSelectionFeedback || hasMapSelection

  useEffect(() => {
    if (!mapLoaded || !mapInstance || !shouldShowSelectedBoundary) return
    for (const layerId of [...countrySelectionBoundaryLayerIds, ...countryHoverFillLayerIds]) {
      if (mapInstance.getLayer(layerId)) mapInstance.moveLayer(layerId)
    }
  }, [
    mapInstance,
    mapLoaded,
    shouldShowSelectedBoundary,
    selectedAlpha2SourceFeatureIds,
    selectedEntityIds,
    selectedSourceFeatureId,
    comparisonSelectedCountries
  ])

  const selectedFillColor = [
    'case',
    ...(quizChoiceFeatureExpressions.length > 0
      ? [['any', ...quizChoiceFeatureExpressions], isMatrixSkin ? '#39f078' : '#36a866']
      : []),
    ['any', ...selectedFeatureExpressions],
    isMinimalSkin
      ? imageLayerActive
        ? '#a17435'
        : '#20201d'
      : isMatrixSkin
        ? '#00d957'
        : '#e5a63b',
    ['any', ...hoveredFeatureExpressions],
    isMinimalSkin ? '#fff0c2' : isMatrixSkin ? '#39de6f' : '#496b86',
    isMinimalSkin ? '#f6f2e9' : isMatrixSkin ? '#04150a' : '#263746'
  ] as unknown as NonNullable<FillLayerSpecification['paint']>['fill-color']
  const accuracyBySourceId = countryCatalog.flatMap((country) => {
    const stats = countryAccuracyByAlpha2?.[country.alpha2]
    const pointsEarned = stats?.pointsEarned ?? stats?.correct ?? 0
    const pointsPossible = stats?.pointsPossible ?? stats?.answered ?? 0
    return pointsPossible > 0 ? [country.sourceFeatureId, pointsEarned / pointsPossible] : []
  })
  const accuracyRateExpression = accuracyBySourceId.length
    ? ['match', ['to-number', ['get', 'sourceId']], ...accuracyBySourceId, -1]
    : -1
  const territoryEntityIds = geographicEntities
    .filter((entity) => entity.kind === 'territory')
    .map((entity) => entity.id)
  const isTerritoryFeature = [
    'match',
    ['get', 'entityId'],
    ...territoryEntityIds.flatMap((entityId) => [entityId, true]),
    false
  ]
  const fillColor = countryAccuracyByAlpha2
    ? ([
        'case',
        isTerritoryFeature,
        isMinimalSkin ? '#ded6c8' : isMatrixSkin ? '#071a0c' : '#344252',
        ['<', accuracyRateExpression, 0],
        isMinimalSkin ? '#ded6c8' : isMatrixSkin ? '#071a0c' : '#344252',
        [
          'interpolate',
          ['linear'],
          accuracyRateExpression,
          0,
          isMatrixSkin ? '#06210d' : '#ffffff',
          1,
          isMatrixSkin ? '#36ff72' : '#c62828'
        ]
      ] as unknown as NonNullable<FillLayerSpecification['paint']>['fill-color'])
    : selectedFillColor

  const fillOpacity110m: NonNullable<FillLayerSpecification['paint']>['fill-opacity'] = [
    'interpolate',
    ['linear'],
    ['zoom'],
    2.98,
    1,
    3,
    0
  ]
  const fillOpacity50m: NonNullable<FillLayerSpecification['paint']>['fill-opacity'] = [
    'interpolate',
    ['linear'],
    ['zoom'],
    2.98,
    0,
    3,
    1,
    4,
    1,
    4.98,
    1,
    5,
    0
  ]
  const fillOpacity10m: NonNullable<FillLayerSpecification['paint']>['fill-opacity'] = [
    'interpolate',
    ['linear'],
    ['zoom'],
    4.98,
    0,
    5,
    1
  ]
  const territoryAlpha = showTerritories ? layerAlpha('territories') : 0
  const getFillOpacity = (
    baseOpacity: NonNullable<FillLayerSpecification['paint']>['fill-opacity']
  ): NonNullable<FillLayerSpecification['paint']>['fill-opacity'] =>
    scaleZoomOpacityExpression(baseOpacity, territoryAlpha) as NonNullable<
      FillLayerSpecification['paint']
    >['fill-opacity']
  const getMaskedTerritoryFillOpacity = (
    opacity: NonNullable<FillLayerSpecification['paint']>['fill-opacity']
  ): NonNullable<FillLayerSpecification['paint']>['fill-opacity'] => {
    if (!Array.isArray(opacity) || opacity[0] !== 'interpolate') return opacity
    const [operator, interpolation, zoomExpression, ...stops] = opacity
    const scaledStops: unknown[] = []
    const opacityMultiplier =
      quizEliminatedFeatureIds.length > 0
        ? [
            '*',
            ['coalesce', ['get', 'opacityMaskMultiplier'], 1],
            [
              'match',
              ['to-string', ['get', 'sourceId']],
              ...quizEliminatedFeatureIds.flatMap((id) => [String(id), 0.18]),
              1
            ]
          ]
        : ['coalesce', ['get', 'opacityMaskMultiplier'], 1]
    for (let index = 0; index < stops.length; index += 2) {
      scaledStops.push(stops[index], ['*', stops[index + 1], opacityMultiplier])
    }
    // Keep zoom as the outermost expression; MapLibre rejects zoom expressions
    // nested inside arithmetic operators for paint properties.
    return [operator, interpolation, zoomExpression, ...scaledStops] as NonNullable<
      FillLayerSpecification['paint']
    >['fill-opacity']
  }

  const fillPaint110m: FillLayerSpecification['paint'] = {
    'fill-color': fillColor,
    // Crossfading resolutions can expose antialiased polygon edges as faint lines.
    'fill-antialias': showBorders,
    'fill-opacity': getMaskedTerritoryFillOpacity(getFillOpacity(fillOpacity110m))
  }
  const fillPaint50m: FillLayerSpecification['paint'] = {
    'fill-color': fillColor,
    'fill-antialias': showBorders,
    'fill-opacity': getMaskedTerritoryFillOpacity(getFillOpacity(fillOpacity50m))
  }
  const fillPaint10m: FillLayerSpecification['paint'] = {
    'fill-color': fillColor,
    'fill-antialias': showBorders,
    'fill-opacity': getMaskedTerritoryFillOpacity(getFillOpacity(fillOpacity10m))
  }
  const hoverFillPaint: FillLayerSpecification['paint'] = {
    'fill-color': isMinimalSkin ? '#e8b856' : isMatrixSkin ? '#39de6f' : '#7dc9ff',
    'fill-opacity': 0.42,
    'fill-antialias': false
  }
  const borderOpacity110m = scaleZoomOpacityExpression(
    ['interpolate', ['linear'], ['zoom'], 2.9, 1, 3, 0],
    layerAlpha('borders')
  ) as NonNullable<LineLayerSpecification['paint']>['line-opacity']
  const borderOpacity50m = scaleZoomOpacityExpression(
    ['interpolate', ['linear'], ['zoom'], 2.9, 0, 3, 1, 4, 1, 4.9, 1, 5, 0],
    layerAlpha('borders')
  ) as NonNullable<LineLayerSpecification['paint']>['line-opacity']
  const borderOpacity10m = scaleZoomOpacityExpression(
    ['interpolate', ['linear'], ['zoom'], 4.9, 0, 5, 1],
    layerAlpha('borders')
  ) as NonNullable<LineLayerSpecification['paint']>['line-opacity']

  const borderPaint110m: LineLayerSpecification['paint'] = {
    'line-color': isMinimalSkin ? '#77736b' : isMatrixSkin ? '#176b34' : '#64748b',
    'line-width': 0.7,
    'line-opacity': borderOpacity110m
  }

  const borderPaint50m: LineLayerSpecification['paint'] = {
    'line-color': isMinimalSkin ? '#77736b' : isMatrixSkin ? '#176b34' : '#64748b',
    'line-width': 0.7,
    'line-opacity': borderOpacity50m
  }

  const borderPaint10m: LineLayerSpecification['paint'] = {
    'line-color': isMinimalSkin ? '#77736b' : isMatrixSkin ? '#176b34' : '#64748b',
    'line-width': 0.7,
    'line-opacity': borderOpacity10m
  }

  const selectionBoundaryPaint = (
    minZoom: number,
    maxZoom: number
  ): LineLayerSpecification['paint'] => ({
    'line-color': imageLayerActive
      ? isMatrixSkin
        ? '#d8ffdf'
        : '#fff1c3'
      : isMinimalSkin
        ? '#20201d'
        : isMatrixSkin
          ? '#55ff82'
          : '#f4c45e',
    'line-width': [
      'interpolate',
      ['linear'],
      ['zoom'],
      minZoom,
      imageLayerActive ? 2 : 1.2,
      maxZoom,
      imageLayerActive ? 3.2 : 2.4
    ],
    'line-opacity': hasMapSelection ? 1 : selectionBoundaryOpacity,
    'line-opacity-transition': { duration: 320, delay: 0 }
  })

  const globeLabelsActive = (globeMode || cameraOrbitMode) && mapZoom < GLOBE_TRANSITION_START_ZOOM
  const labelsForMap = useMemo(() => {
    if (!globeLabelsActive || !mapInstance) return visibleLabels

    return {
      ...visibleLabels,
      features: visibleLabels.features.filter((feature) => {
        const [longitude, latitude] = feature.geometry.coordinates
        return isGlobeLabelVisible(
          mapInstance,
          [longitude, latitude],
          mapZoom,
          GLOBE_TRANSITION_START_ZOOM,
          GLOBE_TRANSITION_END_ZOOM
        )
      })
    }
    // The map mutates in place; this revision re-projects labels after camera movement.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- globeLabelRevision is an external camera invalidation signal.
  }, [globeLabelRevision, globeLabelsActive, mapInstance, mapZoom, visibleLabels])

  const labelsForMapDisplay = useMemo(() => {
    const features = labelsForMap.features
      .filter(
        (feature) =>
          !showResources ||
          !getResourceIndustryFactsForMapFeature(
            feature.properties.entityId,
            feature.properties.sourceFeatureId
          ).length
      )
      .sort((first, second) => first.properties.priority - second.properties.priority)
    return { ...labelsForMap, features: features.slice(0, Math.max(0, density.labels)) }
  }, [density.labels, labelsForMap, showResources])

  const marineLabelsForMap = useMemo<
    FeatureCollection<Point, { name: string; marineId: string }>
  >(() => {
    const features = visibleMarineLabels.features
      .filter(
        (label) =>
          !globeLabelsActive ||
          !mapInstance ||
          isGlobeLabelVisible(
            mapInstance,
            label.geometry.coordinates as [number, number],
            mapZoom,
            GLOBE_TRANSITION_START_ZOOM,
            GLOBE_TRANSITION_END_ZOOM
          )
      )
      .map((label) => ({
        ...label,
        properties: {
          name:
            language === 'fr'
              ? label.properties.nameFr
              : language === 'es'
                ? label.properties.nameEs
                : label.properties.name,
          marineId: label.properties.marineId
        }
      }))
    return { type: 'FeatureCollection', features }
  }, [globeLabelsActive, language, mapInstance, mapZoom, globeLabelRevision, visibleMarineLabels])

  const filterReferenceLabels = useCallback(
    <T extends { geometry: { coordinates: number[] } }>(features: T[]): T[] => {
      if (!globeLabelsActive || !mapInstance) return features
      return features.filter((feature) =>
        isGlobeLabelVisible(
          mapInstance,
          feature.geometry.coordinates as [number, number],
          mapZoom,
          GLOBE_TRANSITION_START_ZOOM,
          GLOBE_TRANSITION_END_ZOOM
        )
      )
    },
    [globeLabelsActive, mapInstance, mapZoom, globeLabelRevision]
  )
  const filterVisibleTimeZoneLabels = useCallback(
    <T extends { geometry: { coordinates: number[] } }>(features: T[]): T[] => {
      if (!globeLabelsActive || !mapInstance) return features
      return features.filter((feature) =>
        isGlobeCoordinateVisible(
          mapInstance,
          feature.geometry.coordinates as [number, number],
          mapZoom,
          GLOBE_TRANSITION_START_ZOOM,
          GLOBE_TRANSITION_END_ZOOM
        )
      )
    },
    [globeLabelsActive, mapInstance, mapZoom, globeLabelRevision]
  )
  const visibleTimeZoneLabels = useMemo(() => {
    if (!mapInstance) return timeZoneLabels
    const bounds = mapInstance.getBounds()
    return createVisibleTimeZoneLabels([
      bounds.getWest(),
      bounds.getSouth(),
      bounds.getEast(),
      bounds.getNorth()
    ])
  }, [globeLabelRevision, mapInstance, mapViewRevision, mapZoom])
  const timeZoneLabelsForMap = useMemo(
    () => ({
      ...visibleTimeZoneLabels,
      features: filterVisibleTimeZoneLabels(visibleTimeZoneLabels.features)
    }),
    [filterVisibleTimeZoneLabels, visibleTimeZoneLabels]
  )
  const coordinateLabelsForMap = useMemo(
    () => ({
      ...coordinateGridLabels,
      features: filterReferenceLabels(coordinateGridLabels.features)
    }),
    [filterReferenceLabels]
  )

  const marineBoundariesForMap = useMemo<
    FeatureCollection<MultiLineString, MarineOutlineProperties>
  >(
    () => ({
      ...marineBoundaryLayerData,
      features: marineBoundaryLayerData.features.filter(
        (feature) => feature.properties.minZoom <= mapZoom
      )
    }),
    [mapZoom]
  )

  useEffect(() => {
    if (showMarineLabels) return
    const frame = window.requestAnimationFrame(() => {
      clearMarineBoundaryHover()
      setSelectedMarineBoundaryLines({ type: 'FeatureCollection', features: [] })
      setSelectedMarineFeature(null)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [clearMarineBoundaryHover, showMarineLabels])

  const useDetailedRiverData = mapZoom >= 5
  const displayedRiverData = useMemo(
    () =>
      prepareRiverLineData(
        riverData as unknown as RiverLineCollection,
        useDetailedRiverData,
        density.rivers
      ),
    [density.rivers, useDetailedRiverData]
  )

  const displayedMountainData = useMemo(
    () => ({
      ...mountainPeakData,
      features: [...mountainPeakData.features]
        .sort((first, second) => {
          const left = first.properties as { rank?: number; elevation?: number }
          const right = second.properties as { rank?: number; elevation?: number }
          return (
            (left.rank ?? Number.MAX_SAFE_INTEGER) - (right.rank ?? Number.MAX_SAFE_INTEGER) ||
            (right.elevation ?? 0) - (left.elevation ?? 0)
          )
        })
        .slice(0, Math.max(0, density.mountains))
    }),
    [density.mountains]
  )

  const physicalMapMarkers = useMemo<PhysicalMapMarker[]>(() => {
    if (!mapInstance || !mapLoaded || (!showRivers && !showMountains && !showSummits)) return []

    const minimumSpacing = Math.max(28, 92 - mapZoom * 9)
    const canvas = mapInstance.getCanvas()
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    const candidates: PhysicalMapMarker[] = []
    const localized = (properties: PhysicalPointFeature): string =>
      language === 'fr'
        ? properties.name
        : language === 'es'
          ? properties.nameEs
          : properties.nameEn
    const localizedRangeText = (text: MountainRangeRecord['landscape']): string =>
      text[language] ?? text.en

    if (showRivers && density.rivers > 0) {
      const rivers = [...(riverLabelData.features as unknown as PhysicalPointFeature[])]
        .sort((first, second) => first.rank - second.rank)
        .slice(0, density.rivers)
      for (const feature of rivers) {
        const name = localized(feature)
        if (!name) continue
        const [baseLongitude, baseLatitude] = feature.coordinates ?? []
        if (baseLongitude === undefined || baseLatitude === undefined) continue
        const [longitude, latitude] = getRiverLabelCoordinate(mapInstance, name, [
          baseLongitude,
          baseLatitude
        ])
        candidates.push({
          id: `river:${name.toLocaleLowerCase()}`,
          longitude,
          latitude,
          kind: 'river',
          name,
          nameEn: feature.nameEn,
          nameEs: feature.nameEs,
          rank: feature.rank
        })
      }
    }

    if (showMountains) {
      const allPeaks = mountainPeakData.features as unknown as MountainPeakMapFeature[]
      for (const range of mountainRanges) {
        const [west, south, east, north] = range.catalogueBounds
        const cataloguedPeaks = allPeaks.filter(({ geometry }) => {
          const [longitude, latitude] = geometry.coordinates
          return longitude >= west && longitude <= east && latitude >= south && latitude <= north
        })
        const rangeName = localizedRangeText(range.name)
        const highestPeak = mountainRangeHighPoints[range.id]
        const highestPeakName = highestPeak ? localizedRangeText(highestPeak.name) : null
        const projectedRange = mapInstance.project(range.center)
        candidates.push({
          id: `range:${range.id}`,
          longitude: range.center[0],
          latitude: range.center[1],
          kind: 'range',
          name: rangeName,
          tooltipAlignment:
            projectedRange.x < 150 ? 'left' : projectedRange.x > width - 150 ? 'right' : 'center',
          tooltipBelow: projectedRange.y < 140,
          detail: highestPeak?.elevationMeters
            ? `${highestPeak.elevationMeters.toLocaleString(language)} m`
            : undefined,
          rank: 0,
          rangeInfo: {
            summitCount: cataloguedPeaks.length,
            highestPeakName,
            highestElevationMeters: highestPeak?.elevationMeters ?? null,
            lengthKm: range.lengthKm,
            landscape: localizedRangeText(range.landscape),
            attendance: localizedRangeText(range.attendance),
            hiking: localizedRangeText(range.hiking),
            mountaineering: localizedRangeText(range.mountaineering)
          }
        })
      }
    }

    if (showSummits && density.mountains > 0) {
      const peaks = [...(mountainPeakData.features as unknown as MountainPeakMapFeature[])]
        .sort(
          (first, second) =>
            first.properties.rank - second.properties.rank ||
            (second.properties.elevation ?? 0) - (first.properties.elevation ?? 0)
        )
        .slice(0, density.mountains)
      for (const feature of peaks) {
        const { properties } = feature
        if (!properties.name) continue
        const [longitude, latitude] = feature.geometry.coordinates
        candidates.push({
          id: `mountain:${properties.name.toLocaleLowerCase()}`,
          longitude,
          latitude,
          kind: 'mountain',
          name: localized(properties),
          detail: properties.elevation
            ? `${properties.elevation.toLocaleString(language)} m`
            : undefined,
          rank: properties.rank
        })
      }
    }

    candidates.sort((left, right) => left.rank - right.rank || left.kind.localeCompare(right.kind))
    const accepted: { marker: PhysicalMapMarker; x: number; y: number }[] = []
    const seen = new Set<string>()
    for (const marker of candidates) {
      const uniqueKey = `${marker.kind}:${marker.name}`
      if (seen.has(uniqueKey)) continue
      const point = mapInstance.project([marker.longitude, marker.latitude])
      if (point.x < 12 || point.y < 12 || point.x > width - 12 || point.y > height - 12) continue
      if (
        (globeMode || cameraOrbitMode) &&
        !isGlobeLabelVisible(
          mapInstance,
          [marker.longitude, marker.latitude],
          mapZoom,
          GLOBE_TRANSITION_START_ZOOM,
          GLOBE_TRANSITION_END_ZOOM
        )
      )
        continue
      if (
        marker.id !== physicalQuizTargetId &&
        accepted.some(({ x, y }) => Math.hypot(point.x - x, point.y - y) < minimumSpacing)
      )
        continue
      accepted.push({ marker, x: point.x, y: point.y })
      seen.add(uniqueKey)
    }
    return accepted.map(({ marker }) => marker)
    // The map mutates in place; this revision refreshes marker screen positions after movement.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mapViewRevision is an external camera invalidation signal.
  }, [
    cameraOrbitMode,
    globeMode,
    language,
    mapInstance,
    mapLoaded,
    mapViewRevision,
    physicalQuizTargetId,
    mapZoom,
    showMountains,
    showSummits,
    showRivers,
    density.mountains,
    density.rivers
  ])
  const eliminatedMarineAreas = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: marineRegions.features.filter((feature) =>
        quizEliminatedMarineIds.includes(feature.properties.marineId ?? '')
      )
    }),
    [quizEliminatedMarineIds]
  )
  const marineChoiceAreas = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: marineRegions.features.filter((feature) =>
        quizChoiceMarineIds.includes(feature.properties.marineId ?? '')
      )
    }),
    [quizChoiceMarineIds]
  )

  useEffect(() => {
    if (
      (selectedPhysicalFeature?.marker.kind === 'river' && !showRivers) ||
      (selectedPhysicalFeature?.marker.kind === 'mountain' && !showSummits) ||
      (selectedPhysicalFeature?.marker.kind === 'range' && !showMountains)
    ) {
      // The layer visibility is controlled outside this map; close its detail popup when that source disappears.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedPhysicalFeature(null)
    }
  }, [selectedPhysicalFeature, showMountains, showRivers, showSummits])

  const riverColor = imageLayerActive
    ? '#5acbfa'
    : isMinimalSkin
      ? '#5f8296'
      : isMatrixSkin
        ? '#00d76b'
        : '#57b9df'
  const mountainColor = imageLayerActive
    ? '#ffd36a'
    : isMinimalSkin
      ? '#827762'
      : isMatrixSkin
        ? '#62ff8c'
        : '#e6bd78'

  const labelLayout: SymbolLayerSpecification['layout'] = {
    'text-field': ['get', 'name'],
    'text-size': globeLabelsActive
      ? [
          'interpolate',
          ['linear'],
          ['zoom'],
          -1,
          6,
          GLOBE_TRANSITION_END_ZOOM,
          7,
          GLOBE_TRANSITION_START_ZOOM,
          9.25
        ]
      : ['interpolate', ['linear'], ['zoom'], 1, 8, 3, 9, 5, 10, 12, 11],
    'text-font': ['Open Sans Regular'],
    'symbol-sort-key': ['get', 'priority'],
    'text-padding': globeLabelsActive ? 0 : 2,
    'text-allow-overlap': false,
    'text-ignore-placement': false
  }

  const labelPaint: SymbolLayerSpecification['paint'] = {
    'text-color': imageLayerActive
      ? '#ffffff'
      : isMinimalSkin
        ? '#20201d'
        : isMatrixSkin
          ? '#aaffbf'
          : '#ffffff',
    'text-halo-color': imageLayerActive
      ? '#101820'
      : isMinimalSkin
        ? '#f2eee5'
        : isMatrixSkin
          ? '#010803'
          : '#101820',
    'text-halo-width': imageLayerActive ? 1.35 : 1,
    'text-opacity': layerAlpha('labels')
  }

  const perspectiveAreaComparisonPanel = perspectiveDrag && (
    <aside
      className={`perspective-area-comparison${perspectiveComparisonPortal ? ' is-toolbar' : ''}`}
      aria-live="polite"
    >
      <div className="perspective-area-comparison-item">
        <span>
          {t(perspectiveDrag.members.length > 1 ? 'Territoires déplacés' : 'Territoire déplacé')}
        </span>
        <strong>{perspectiveDrag.name}</strong>
        <small>
          {t(perspectiveDrag.members.length > 1 ? 'Superficie totale du groupe' : 'Superficie')} ·{' '}
          {getPerspectiveAreaLabel(
            perspectiveDrag.areaKm2,
            language === 'fr' ? 'fr-FR' : language === 'es' ? 'es-ES' : 'en-US'
          )}
        </small>
      </div>
      <div className="perspective-area-comparison-item">
        <span>{t('Sous le fantôme')}</span>
        <strong>
          {activePerspectiveOverlap === null
            ? '…'
            : (activePerspectiveOverlap.name ?? t('Aucun territoire'))}
        </strong>
        <small>
          {t('Superficie')} ·{' '}
          {activePerspectiveOverlap?.name
            ? getPerspectiveAreaLabel(
                activePerspectiveOverlap.areaKm2,
                language === 'fr' ? 'fr-FR' : language === 'es' ? 'es-ES' : 'en-US'
              )
            : '—'}
        </small>
      </div>
    </aside>
  )

  return (
    <div
      className={`world-map-shell${mapMagnifier ? ' has-map-magnifier' : ''}${isMeasurementActive ? ' has-map-measurement' : ''}${perspectiveCorrectionEnabled ? ' perspective-correction-active' : ''}${cameraOrbitMode ? ' camera-orbit-mode' : ''}${cameraOrbitMode && cameraPanMode ? ' camera-pan-mode' : ''}${perspectiveAdjusting ? ' is-adjusting-perspective' : ''}${drawingTool ? ' has-drawing-tool' : ''}${opacityMaskPlacement ? ` is-placing-opacity-mask mask-placement-${opacityMaskPlacementKind ?? 'circle'}` : ''}${opacityMaskPlacementPreview ? ' has-opacity-mask-preview' : ''}${hoveredCountry && !drawingTool && !perspectiveCorrectionEnabled && !opacityMaskPlacement ? ' has-country-hover' : ''}`}
    >
      <Map
        ref={setWorldMapRef}
        attributionControl={false}
        onLoad={(event) => {
          event.target.setPaintProperty('background', 'background-color', mapBackgroundColor)
          setMapInstance(event.target)
          setMapLoaded(true)
          setMapZoom(event.target.getZoom())
          setCameraRotation({
            yaw: event.target.getBearing(),
            pitch: event.target.getPitch(),
            roll: normalizeCameraAngle(event.target.getRoll())
          })
          updateVisibleLabels()
          focusOnQuizBaseView()
          scheduleFlagOverlayUpdate()
          setResourceOverlayRevision((current) => current + 1)
        }}
        onMove={(event) => {
          if (
            isMeasurementActive &&
            measurementPointerPointRef.current &&
            !mapMagnifierRef.current
          ) {
            const cursor = event.target.unproject([
              measurementPointerPointRef.current.x,
              measurementPointerPointRef.current.y
            ])
            updateMeasurementCursor(
              [cursor.lng, cursor.lat],
              measurementPointerPointRef.current,
              event.target
            )
          }
          if (mapMagnifierRef.current) return
          if (cameraOrbitMode) {
            const map = mapRef.current?.getMap()
            if (map) {
              if (!cameraFreeMode) {
                const center = map.getCenter()
                cameraUnwrappedYawRef.current = center.lng
                cameraUnwrappedPitchRef.current = center.lat
              } else if (!cameraFreeRotationApplyingRef.current) {
                captureFreeCameraPosition(map)
                cameraFreeRotationRef.current = {
                  yaw: map.getBearing(),
                  pitch: map.getPitch(),
                  roll: map.getRoll()
                }
              }
              if (cameraControlsOpen) {
                if (cameraFreeMode) {
                  setCameraRotation({
                    yaw: normalizeCameraAngle(map.getBearing()),
                    pitch: map.getPitch(),
                    roll: normalizeCameraAngle(map.getRoll())
                  })
                } else {
                  setCameraRotation({
                    yaw: normalizeCameraAngle(cameraUnwrappedYawRef.current),
                    pitch: normalizeCameraLatitude(cameraUnwrappedPitchRef.current),
                    roll: normalizeCameraAngle(map.getRoll())
                  })
                }
              }
            }
          }
          if (
            (!globeMode && !cameraOrbitMode) ||
            event.viewState.zoom >= GLOBE_TRANSITION_START_ZOOM
          ) {
            globeLabelsRequestedRef.current = false
            return
          }
          if (!globeLabelsRequestedRef.current) {
            globeLabelsRequestedRef.current = true
            if (!showFlagTerritories) updateVisibleLabels()
          }
          const now = performance.now()
          if (now - lastGlobeOverlayUpdateRef.current < 100) return
          lastGlobeOverlayUpdateRef.current = now
          if (showFlagTerritories) return
          setMapZoom(event.viewState.zoom)
          setGlobeLabelRevision((current) => current + 1)
          if (showResources || showRivers || showMountains || showSummits) {
            scheduleFlagOverlayUpdate()
          }
        }}
        onMoveEnd={() => {
          if (mapMagnifierRef.current) return
          const map = mapRef.current?.getMap()
          if (map) {
            setMapZoom(map.getZoom())
            setGlobeLabelRevision((current) => current + 1)
            const center = map.getCenter()
            onCameraViewChange?.({
              longitude: center.lng,
              latitude: center.lat,
              zoom: map.getZoom(),
              bearing: map.getBearing(),
              pitch: map.getPitch(),
              roll: map.getRoll(),
              orbitMode: cameraOrbitMode,
              freeMode: cameraFreeMode
            })
          }
          updateVisibleLabels()
          setResourceOverlayRevision((current) => current + 1)
          setMapViewRevision((current) => current + 1)
        }}
        onIdle={scheduleFlagOverlayUpdate}
        onResize={() => {
          updateVisibleLabels()
          scheduleFlagOverlayUpdate()
          setResourceOverlayRevision((current) => current + 1)
        }}
        onMouseMove={handleWorldMapMouseMove}
        onMouseDown={handleMeasurementMouseDown}
        onMouseLeave={() => {
          if (mapMagnifierRef.current) return
          if (isMeasurementActive) {
            setMeasurementCursor(null)
            setMeasurementSnapActive(false)
          }
          clearMarineBoundaryHover()
          handleCountryLeave()
        }}
        initialViewState={{
          longitude: 0,
          latitude: 0,
          zoom: WORLD_BASE_ZOOM
        }}
        minZoom={0}
        maxZoom={12}
        mapStyle={mapStyle}
        dragPan={
          !measurementPointerDragActive &&
          !measurementBoxSelectActive &&
          !mapMagnifier &&
          !perspectiveCorrectionEnabled &&
          (!cameraOrbitMode || cameraPanMode)
        }
        scrollZoom={!mapMagnifier && !cameraOrbitMode}
        doubleClickZoom={!perspectiveCorrectionEnabled}
        keyboard={!perspectiveCorrectionEnabled}
        boxZoom={!perspectiveCorrectionEnabled}
        dragRotate={!perspectiveCorrectionEnabled && !cameraOrbitMode}
        touchZoomRotate={!perspectiveCorrectionEnabled && !cameraOrbitMode}
        touchPitch={!perspectiveCorrectionEnabled && !cameraOrbitMode}
        interactiveLayerIds={[
          ...countryFillLayerIds,
          'small-country-locator-hit-area',
          ...(showRivers ? physicalRiverLayerIds : []),
          ...(showMarineLabels ? ['marine-place-labels'] : [])
        ]}
        style={{
          width: '100%',
          height: '100%'
        }}
      >
        {/* Recréer la source raster garantit que la texture WebGL reçoit aussi son alpha masqué. */}
        {topographySourceUrl && (
          <Source
            key={`earth-topography:${topographySourceUrl}`}
            id="earth-topography"
            type="image"
            url={topographySourceUrl}
            coordinates={
              globeTopographyTexture ? globeEarthTextureCoordinates : earthTextureCoordinates
            }
          >
            <Layer
              id="earth-topography-raster"
              type="raster"
              layout={{ visibility: showTopography ? 'visible' : 'none' }}
              paint={{
                'raster-opacity': showTopography ? layerAlpha('topography') : 0,
                'raster-resampling': 'linear',
                'raster-fade-duration': 0
              }}
            />
          </Source>
        )}

        {satelliteSourceUrl && (
          <Source
            key={`real-earth-imagery:${satelliteSourceUrl}`}
            id="real-earth-imagery"
            type="image"
            url={satelliteSourceUrl}
            coordinates={
              globeSatelliteTexture ? globeEarthTextureCoordinates : earthTextureCoordinates
            }
          >
            <Layer
              id="real-earth-imagery-raster"
              type="raster"
              layout={{ visibility: realLayer ? 'visible' : 'none' }}
              paint={{
                'raster-opacity': realLayer
                  ? (realLayer === 'clouds' ? 0.88 : 1) * layerAlpha('texture')
                  : 0,
                'raster-resampling': 'linear',
                'raster-fade-duration': 0
              }}
            />
          </Source>
        )}

        {/* Résolution mondiale : 110m */}
        <Source id="countries-110m-territory-fills" type="geojson" data={maskedWorld110mFlagMap}>
          <Layer
            id="countries-fill-110m"
            type="fill"
            minzoom={0}
            maxzoom={3}
            paint={fillPaint110m}
          />
        </Source>
        <Source id="countries-110m" type="geojson" data={world110mFlagMap}>
          {showWrongAnswerFeedback && (
            <Layer
              id="countries-wrong-answer-110m"
              type="fill"
              minzoom={0}
              maxzoom={3}
              filter={wrongAnswerFeatureFilter}
              paint={{
                'fill-color': '#ef4444',
                'fill-translate': [0, 0],
                'fill-translate-anchor': 'viewport',
                'fill-antialias': false,
                'fill-opacity': 0
              }}
            />
          )}

          {showBorders && (
            <Layer
              id="countries-borders-110m"
              type="line"
              minzoom={0}
              maxzoom={3}
              paint={borderPaint110m}
            />
          )}

          {shouldShowSelectedBoundary && (
            <Layer
              id="countries-selected-boundary-110m"
              type="line"
              minzoom={0}
              maxzoom={3}
              filter={selectedFeatureFilter}
              paint={selectionBoundaryPaint(0, 3)}
            />
          )}
          <Layer
            id="countries-hover-fill-110m"
            type="fill"
            minzoom={0}
            maxzoom={3}
            filter={
              ['any', ...hoveredFeatureExpressions] as NonNullable<FillLayerSpecification['filter']>
            }
            paint={hoverFillPaint}
          />
        </Source>

        {/* Résolution intermédiaire : 50m */}
        <Source id="countries-50m-territory-fills" type="geojson" data={maskedWorld50mFlagMap}>
          <Layer id="countries-fill-50m" type="fill" minzoom={2} maxzoom={5} paint={fillPaint50m} />
        </Source>
        <Source id="countries-50m" type="geojson" data={world50mFlagMap}>
          {showWrongAnswerFeedback && (
            <Layer
              id="countries-wrong-answer-50m"
              type="fill"
              minzoom={2}
              maxzoom={5}
              filter={wrongAnswerFeatureFilter}
              paint={{
                'fill-color': '#ef4444',
                'fill-translate': [0, 0],
                'fill-translate-anchor': 'viewport',
                'fill-antialias': false,
                'fill-opacity': 0
              }}
            />
          )}

          {showBorders && (
            <Layer
              id="countries-borders-50m"
              type="line"
              minzoom={2}
              maxzoom={5}
              paint={borderPaint50m}
            />
          )}

          {shouldShowSelectedBoundary && (
            <Layer
              id="countries-selected-boundary-50m"
              type="line"
              minzoom={2}
              maxzoom={5}
              filter={selectedFeatureFilter}
              paint={selectionBoundaryPaint(2, 5)}
            />
          )}
          <Layer
            id="countries-hover-fill-50m"
            type="fill"
            minzoom={2}
            maxzoom={5}
            filter={
              ['any', ...hoveredFeatureExpressions] as NonNullable<FillLayerSpecification['filter']>
            }
            paint={hoverFillPaint}
          />
        </Source>

        {/* Résolution détaillée : 10m */}
        <Source id="countries-10m-territory-fills" type="geojson" data={maskedWorld10mFlagMap}>
          <Layer id="countries-fill-10m" type="fill" minzoom={4} paint={fillPaint10m} />
        </Source>
        <Source id="countries-10m" type="geojson" data={world10mFlagMap}>
          {showWrongAnswerFeedback && (
            <Layer
              id="countries-wrong-answer-10m"
              type="fill"
              minzoom={4}
              filter={wrongAnswerFeatureFilter}
              paint={{
                'fill-color': '#ef4444',
                'fill-translate': [0, 0],
                'fill-translate-anchor': 'viewport',
                'fill-antialias': false,
                'fill-opacity': 0
              }}
            />
          )}

          {showBorders && (
            <Layer id="countries-borders-10m" type="line" minzoom={4} paint={borderPaint10m} />
          )}

          {shouldShowSelectedBoundary && (
            <Layer
              id="countries-selected-boundary-10m"
              type="line"
              minzoom={4}
              filter={selectedFeatureFilter}
              paint={selectionBoundaryPaint(4, 8)}
            />
          )}
          <Layer
            id="countries-hover-fill-10m"
            type="fill"
            minzoom={4}
            filter={
              ['any', ...hoveredFeatureExpressions] as NonNullable<FillLayerSpecification['filter']>
            }
            paint={hoverFillPaint}
          />
        </Source>

        {showTimeZones && (
          <Source id="time-zone-reference-data" type="geojson" data={timeZoneBoundaries}>
            <Layer
              id="time-zone-boundaries"
              type="line"
              paint={{
                'line-color': isMatrixSkin ? '#39de6f' : isMinimalSkin ? '#9a6d31' : '#f1bf66',
                'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.45, 6, 1],
                'line-opacity': 0.82
              }}
            />
          </Source>
        )}
        {showTimeZones && showTimeZoneLabels && (
          <Source id="time-zone-label-data" type="geojson" data={timeZoneLabelsForMap}>
            <Layer
              id="time-zone-offset-labels"
              type="symbol"
              layout={{
                'text-field': ['get', 'utcFormat'],
                'text-font': ['Open Sans Regular'],
                'text-size': ['interpolate', ['linear'], ['zoom'], 0, 8, 5, 11],
                'text-allow-overlap': false
              }}
              paint={{
                'text-color': isMatrixSkin ? '#b5ffc7' : isMinimalSkin ? '#382712' : '#fff1cb',
                'text-halo-color': isMinimalSkin ? '#f6f2e9' : '#101820',
                'text-halo-width': 1.1
              }}
            />
          </Source>
        )}
        {showCoordinates && (
          <Source id="coordinate-grid-data" type="geojson" data={completeCoordinateGrid}>
            <Layer
              id="coordinate-grid-lines"
              type="line"
              minzoom={0}
              maxzoom={4.5}
              filter={['==', ['get', 'interval'], 15]}
              paint={{
                'line-color': isMatrixSkin ? '#5d976b' : isMinimalSkin ? '#786d5a' : '#91a5b7',
                'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.35, 7, 0.7],
                'line-opacity': isMinimalSkin ? 0.42 : 0.32
              }}
            />
            <Layer
              id="coordinate-grid-detail-lines"
              type="line"
              minzoom={4.5}
              maxzoom={7}
              filter={['==', ['get', 'interval'], 5]}
              paint={{
                'line-color': isMatrixSkin ? '#5d976b' : isMinimalSkin ? '#786d5a' : '#91a5b7',
                'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.35, 7, 0.7],
                'line-opacity': isMinimalSkin ? 0.42 : 0.32
              }}
            />
            <Layer
              id="coordinate-grid-fine-lines"
              type="line"
              minzoom={7}
              filter={['==', ['get', 'interval'], 1]}
              paint={{
                'line-color': isMatrixSkin ? '#5d976b' : isMinimalSkin ? '#786d5a' : '#91a5b7',
                'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.35, 7, 0.7],
                'line-opacity': isMinimalSkin ? 0.42 : 0.32
              }}
            />
          </Source>
        )}
        {showCoordinates && (
          <Source id="coordinate-grid-label-data" type="geojson" data={coordinateLabelsForMap}>
            <Layer
              id="coordinate-grid-labels"
              type="symbol"
              layout={{
                'text-field': [
                  'get',
                  language === 'en' ? 'labelEn' : language === 'es' ? 'labelEs' : 'label'
                ],
                'text-font': ['Open Sans Regular'],
                'text-size': 9,
                'text-allow-overlap': false
              }}
              paint={{
                'text-color': isMatrixSkin ? '#c1e9cb' : isMinimalSkin ? '#514637' : '#d7e4ef',
                'text-halo-color': isMinimalSkin ? '#f6f2e9' : '#101820',
                'text-halo-width': 1
              }}
            />
          </Source>
        )}
        {showReferenceParallels && (
          <Source id="reference-parallels-data" type="geojson" data={referenceParallels}>
            <Layer
              id="reference-parallel-lines"
              type="line"
              paint={{
                'line-color': isMatrixSkin ? '#ff806b' : isMinimalSkin ? '#9c4e3a' : '#ff8b6a',
                'line-width': ['interpolate', ['linear'], ['zoom'], 0, 1.1, 7, 1.8],
                'line-opacity': 0.9
              }}
            />
            <Layer
              id="reference-parallel-labels"
              type="symbol"
              layout={{
                'text-field': [
                  'get',
                  language === 'en' ? 'labelEn' : language === 'es' ? 'labelEs' : 'label'
                ],
                'text-font': ['Open Sans Regular'],
                'text-size': 10,
                'symbol-placement': 'line',
                'symbol-spacing': 720,
                'text-keep-upright': true,
                'text-allow-overlap': false
              }}
              paint={{
                'text-color': isMatrixSkin ? '#ffad9f' : isMinimalSkin ? '#603023' : '#ffd1bd',
                'text-halo-color': isMinimalSkin ? '#f6f2e9' : '#101820',
                'text-halo-width': 1.3
              }}
            />
          </Source>
        )}

        {(showTerritories || (showLabels && density.labels > 0)) && (
          <Source id="low-zoom-country-markers" type="geojson" data={lowZoomMissingCountryMarkers}>
            {showTerritories && (
              <Layer
                id="low-zoom-country-boundary-fallbacks"
                type="circle"
                minzoom={0}
                maxzoom={3}
                paint={{
                  'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 1.8, 3, 3.1],
                  'circle-color': [
                    'case',
                    ['any', ...selectedFeatureExpressions],
                    isMinimalSkin ? '#20201d' : isMatrixSkin ? '#00d957' : '#e5a63b',
                    ['any', ...hoveredFeatureExpressions],
                    isMinimalSkin ? '#e8b856' : isMatrixSkin ? '#39de6f' : '#7dc9ff',
                    isMinimalSkin ? '#f6f2e9' : isMatrixSkin ? '#04150a' : '#263746'
                  ] as NonNullable<CircleLayerSpecification['paint']>['circle-color'],
                  'circle-stroke-color': [
                    'case',
                    ['any', ...selectedFeatureExpressions],
                    isMinimalSkin ? '#fffdf8' : isMatrixSkin ? '#aaffbf' : '#f8e1a7',
                    isMinimalSkin ? '#77736b' : isMatrixSkin ? '#176b34' : '#9aafc0'
                  ] as NonNullable<CircleLayerSpecification['paint']>['circle-stroke-color'],
                  'circle-stroke-width': [
                    'case',
                    ['any', ...selectedFeatureExpressions],
                    1.5,
                    0.8
                  ] as NonNullable<CircleLayerSpecification['paint']>['circle-stroke-width'],
                  'circle-opacity': territoryAlpha,
                  'circle-stroke-opacity': territoryAlpha
                }}
              />
            )}
            {showLabels && density.labels > 0 && (
              <Layer
                id="low-zoom-country-marker-symbols"
                type="symbol"
                minzoom={0}
                maxzoom={3}
                layout={{
                  'text-field': '◆',
                  'text-font': ['Open Sans Regular'],
                  'text-size': ['interpolate', ['linear'], ['zoom'], 0, 9, 2, 12, 3, 0],
                  'text-anchor': 'center',
                  'text-allow-overlap': true,
                  'text-ignore-placement': true
                }}
                paint={{
                  'text-color': [
                    'case',
                    ['any', ...selectedFeatureExpressions],
                    isMinimalSkin ? '#20201d' : isMatrixSkin ? '#00d957' : '#ffd166',
                    ['any', ...hoveredFeatureExpressions],
                    isMinimalSkin ? '#20201d' : isMatrixSkin ? '#afffc3' : '#e8f6ff',
                    isMinimalSkin ? '#486b8c' : isMatrixSkin ? '#00d9db' : '#54bbf4'
                  ] as NonNullable<SymbolLayerSpecification['paint']>['text-color'],
                  'text-halo-color': isMinimalSkin
                    ? '#f6f2e9'
                    : isMatrixSkin
                      ? '#010803'
                      : '#101820',
                  'text-halo-width': 1.2,
                  'text-opacity': scaleZoomOpacityExpression(
                    ['interpolate', ['linear'], ['zoom'], 0, 0.8, 2, 1, 3, 0],
                    layerAlpha('labels')
                  ) as NonNullable<SymbolLayerSpecification['paint']>['text-opacity']
                }}
              />
            )}
          </Source>
        )}

        {showTerritories && (
          <Source
            id="medium-zoom-country-markers"
            type="geojson"
            data={mediumZoomMissingCountryMarkers}
          >
            <Layer
              id="medium-zoom-country-boundary-fallbacks"
              type="circle"
              minzoom={2}
              maxzoom={5}
              paint={{
                'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 2.4, 5, 3.4],
                'circle-color': [
                  'case',
                  ['any', ...selectedFeatureExpressions],
                  isMinimalSkin ? '#20201d' : isMatrixSkin ? '#00d957' : '#e5a63b',
                  ['any', ...hoveredFeatureExpressions],
                  isMinimalSkin ? '#e8b856' : isMatrixSkin ? '#39de6f' : '#7dc9ff',
                  isMinimalSkin ? '#f6f2e9' : isMatrixSkin ? '#04150a' : '#263746'
                ] as NonNullable<CircleLayerSpecification['paint']>['circle-color'],
                'circle-stroke-color': isMinimalSkin
                  ? '#77736b'
                  : isMatrixSkin
                    ? '#176b34'
                    : '#9aafc0',
                'circle-stroke-width': 1,
                'circle-opacity': territoryAlpha,
                'circle-stroke-opacity': territoryAlpha
              }}
            />
          </Source>
        )}

        {showRivers && density.rivers > 0 && (
          <Source
            id="physical-rivers"
            type="geojson"
            data={displayedRiverData as unknown as FeatureCollection}
          >
            <Layer
              id="physical-rivers-major"
              type="line"
              minzoom={0}
              filter={majorRiverFilter}
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
              paint={{
                'line-color': riverColor,
                'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.65, 5, 1.35, 10, 2.2],
                'line-opacity': 0.9 * layerAlpha('rivers')
              }}
            />
            <Layer
              id="physical-rivers-regional"
              type="line"
              minzoom={0}
              filter={regionalRiverFilter}
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
              paint={{
                'line-color': riverColor,
                'line-width': ['interpolate', ['linear'], ['zoom'], 2.5, 0.55, 7, 1.35],
                'line-opacity': 0.74 * layerAlpha('rivers')
              }}
            />
            <Layer
              id="physical-rivers-local"
              type="line"
              minzoom={0}
              filter={localRiverFilter}
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
              paint={{
                'line-color': riverColor,
                'line-width': ['interpolate', ['linear'], ['zoom'], 4.5, 0.5, 8, 1.25],
                'line-opacity': 0.6 * layerAlpha('rivers')
              }}
            />
          </Source>
        )}

        {showSummits && density.mountains > 0 && (
          <Source
            id="physical-mountain-peaks"
            type="geojson"
            data={displayedMountainData as unknown as FeatureCollection}
          >
            <Layer
              id="physical-mountain-peaks-major"
              type="circle"
              minzoom={0}
              filter={majorPeakFilter}
              paint={{
                'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 2.2, 5, 3.6, 10, 5.5],
                'circle-color': mountainColor,
                'circle-stroke-color': isMinimalSkin
                  ? '#f2eee5'
                  : isMatrixSkin
                    ? '#010803'
                    : '#101820',
                'circle-stroke-width': 1,
                'circle-opacity': 0.95 * layerAlpha('summits')
              }}
            />
            <Layer
              id="physical-mountain-peaks-regional"
              type="circle"
              minzoom={0}
              filter={regionalPeakFilter}
              paint={{
                'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 2, 6, 3.5, 10, 5],
                'circle-color': mountainColor,
                'circle-stroke-color': isMinimalSkin
                  ? '#f2eee5'
                  : isMatrixSkin
                    ? '#010803'
                    : '#101820',
                'circle-stroke-width': 1,
                'circle-opacity': 0.9 * layerAlpha('summits')
              }}
            />
            <Layer
              id="physical-mountain-peaks-local"
              type="circle"
              minzoom={0}
              filter={localPeakFilter}
              paint={{
                'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 1.8, 9, 3.6],
                'circle-color': mountainColor,
                'circle-stroke-color': isMinimalSkin
                  ? '#f2eee5'
                  : isMatrixSkin
                    ? '#010803'
                    : '#101820',
                'circle-stroke-width': 0.8,
                'circle-opacity': 0.82 * layerAlpha('summits')
              }}
            />
          </Source>
        )}

        {/* Étiquettes indépendantes des résolutions */}
        {quizEliminatedMarineIds.length > 0 && (
          <Source id="marine-quiz-eliminated" type="geojson" data={eliminatedMarineAreas}>
            <Layer
              id="marine-quiz-eliminated-fill"
              type="fill"
              paint={{
                'fill-color': isMinimalSkin ? '#6f6a5f' : isMatrixSkin ? '#07110a' : '#080f16',
                'fill-opacity': 0.58,
                'fill-antialias': false
              }}
            />
          </Source>
        )}
        {quizChoiceMarineIds.length > 0 && (
          <Source id="marine-quiz-choices" type="geojson" data={marineChoiceAreas}>
            <Layer
              id="marine-quiz-choices-fill"
              type="fill"
              paint={{
                'fill-color': isMatrixSkin ? '#39f078' : '#36a866',
                'fill-opacity': 0.48,
                'fill-antialias': false
              }}
            />
            <Layer
              id="marine-quiz-choices-outline"
              type="line"
              paint={{
                'line-color': isMatrixSkin ? '#74ff9f' : '#7ce3a5',
                'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.2, 5, 2.2],
                'line-opacity': 0.95
              }}
            />
          </Source>
        )}
        {showMarineBorders && (
          <Source id="marine-boundaries" type="geojson" data={marineBoundariesForMap}>
            <Layer
              id="marine-boundaries-lines"
              type="line"
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
              paint={{
                'line-color': isMinimalSkin ? '#77736b' : isMatrixSkin ? '#176b34' : '#64748b',
                'line-width': 0.7,
                'line-opacity': 0.8
              }}
            />
          </Source>
        )}
        {showMarineLabels && (
          <Source
            id="marine-hover-boundaries"
            type="geojson"
            data={{
              type: 'FeatureCollection',
              features: [...selectedMarineBoundaryLines.features, ...marineBoundaryLines.features]
            }}
          >
            <Layer
              id="marine-hover-boundary-line"
              type="line"
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
              paint={{
                'line-color': isMatrixSkin ? '#00e4f0' : '#8de4ff',
                'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.2, 5, 2.2],
                'line-opacity': 0.95,
                'line-dasharray': [1.3, 1.1]
              }}
            />
          </Source>
        )}
        {showMarineLabels && (
          <Source id="marine-labels" type="geojson" data={marineLabelsForMap}>
            <Layer
              id="marine-place-labels"
              type="symbol"
              layout={{
                'text-field': ['get', 'name'],
                'text-font': ['Open Sans Regular'],
                'text-size': ['interpolate', ['linear'], ['zoom'], 1, 9, 3, 10, 7, 11],
                'text-max-width': 9,
                'text-padding': 4,
                'text-allow-overlap': false,
                'text-ignore-placement': false
              }}
              paint={{
                'text-color': isMinimalSkin ? '#527b8c' : isMatrixSkin ? '#00cddd' : '#79c9e5',
                'text-halo-color': isMinimalSkin
                  ? '#f6f2e9'
                  : isMatrixSkin
                    ? '#010803'
                    : imageLayerActive
                      ? '#173747'
                      : '#071724',
                'text-halo-width': 1.2,
                'text-opacity': 0.92
              }}
            />
          </Source>
        )}
        {selectedMarineFeature && (
          <Marker
            key={`marine-details:${selectedMarineFeature.marineId}`}
            longitude={selectedMarineFeature.longitude}
            latitude={selectedMarineFeature.latitude}
            anchor="center"
            style={{ zIndex: 10001 }}
          >
            <div className="map-marine-detail-anchor">
              <MarineWaterDetails
                name={selectedMarineFeature.name}
                kind={selectedMarineFeature.kind}
                facts={selectedMarineFeature.facts}
                side={selectedMarineFeature.popupSide}
                vertical={selectedMarineFeature.popupVertical}
                onClose={() => setSelectedMarineFeature(null)}
                onShowDetails={() =>
                  setWaterFeatureDetail({
                    type: 'marine',
                    name: selectedMarineFeature.name,
                    kind: selectedMarineFeature.kind,
                    facts: selectedMarineFeature.facts,
                    coordinates: {
                      latitude: selectedMarineFeature.latitude,
                      longitude: selectedMarineFeature.longitude
                    }
                  })
                }
              />
            </div>
          </Marker>
        )}
        {showLabels && !showFlagTerritories && (
          <Source id="country-labels" type="geojson" data={labelsForMapDisplay}>
            <Layer id="countries-labels" type="symbol" layout={labelLayout} paint={labelPaint} />
          </Source>
        )}

        {physicalMapMarkers.map((marker) => {
          const isSelected = selectedPhysicalFeature?.marker.id === marker.id
          const markerLayerId =
            marker.kind === 'river' ? 'rivers' : marker.kind === 'range' ? 'mountains' : 'summits'
          const featureType =
            marker.kind === 'river'
              ? 'Fleuve'
              : marker.kind === 'range'
                ? 'Chaîne de montagnes'
                : 'Sommet'
          const rangeFacts: [string, string][] = marker.rangeInfo
            ? [
                [
                  t('Sommets recensés'),
                  marker.rangeInfo.summitCount > 0
                    ? `≈ ${marker.rangeInfo.summitCount.toLocaleString(language)}`
                    : 'ND'
                ],
                [
                  t('Longueur approximative'),
                  marker.rangeInfo.lengthKm
                    ? `≈ ${marker.rangeInfo.lengthKm.toLocaleString(language)} km`
                    : 'ND'
                ],
                [
                  t('Point culminant'),
                  marker.rangeInfo.highestPeakName && marker.rangeInfo.highestElevationMeters
                    ? `${marker.rangeInfo.highestPeakName} · ${marker.rangeInfo.highestElevationMeters.toLocaleString(language)} m`
                    : 'ND'
                ],
                [t('Paysage'), marker.rangeInfo.landscape],
                [t('Fréquentation'), marker.rangeInfo.attendance],
                [t('Randonnée'), marker.rangeInfo.hiking],
                [t('Alpinisme'), marker.rangeInfo.mountaineering]
              ]
            : []
          const rangeTooltipId = `mountain-range-tooltip-${marker.id.replace(/[^a-z0-9-]/gi, '-')}`
          return (
            <Marker
              key={marker.id}
              longitude={marker.longitude}
              latitude={marker.latitude}
              anchor="center"
              style={{
                pointerEvents: layerAlpha(markerLayerId) > 0 ? 'auto' : 'none',
                zIndex: isSelected ? 10000 : layerStackAlpha(markerLayerId),
                opacity: layerAlpha(markerLayerId)
              }}
            >
              <div className="map-physical-marker-anchor">
                {marker.kind === 'river' ? (
                  <button
                    className={`map-physical-label map-river-label${isSelected ? ' is-selected' : ''}`}
                    type="button"
                    title={`${t(featureType)} — ${marker.name}`}
                    aria-label={`${t(featureType)}: ${marker.name}`}
                    aria-expanded={isSelected}
                    onClick={(event) => {
                      event.stopPropagation()
                      if (physicalQuizActive) onPhysicalQuizClick?.(marker.id)
                      else openPhysicalFeatureDetails(marker)
                    }}
                  >
                    {marker.name}
                  </button>
                ) : marker.kind === 'range' ? (
                  <>
                    <button
                      className={`map-mountain-range-marker${isSelected ? ' is-selected' : ''}`}
                      type="button"
                      aria-label={`${t('Chaîne de montagnes')}: ${marker.name}`}
                      aria-describedby={rangeTooltipId}
                      aria-expanded={isSelected}
                      onClick={(event) => {
                        event.stopPropagation()
                        if (physicalQuizActive) onPhysicalQuizClick?.(marker.id)
                        else openPhysicalFeatureDetails(marker)
                      }}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M2.5 19.5 9 7.7l3.4 5.2 2.1-3.2 7 9.8H2.5Z" />
                        <path d="m6.4 12.4 2.7 1.1 1.6-2.7 2.1 3.2 1.6-1.2 3.1 4.2H6.4Z" />
                      </svg>
                    </button>
                    <div
                      className={`map-mountain-range-tooltip align-${marker.tooltipAlignment ?? 'center'}${marker.tooltipBelow ? ' is-below' : ''}`}
                      id={rangeTooltipId}
                      role="tooltip"
                    >
                      <strong>{marker.name}</strong>
                      <dl>
                        {rangeFacts.map(([label, value]) => (
                          <div key={label}>
                            <dt>{label}</dt>
                            <dd>{value}</dd>
                          </div>
                        ))}
                      </dl>
                      <small>
                        {t('Décompte indicatif du catalogue local dans une emprise approximative.')}
                      </small>
                    </div>
                  </>
                ) : (
                  <button
                    className={`map-mountain-peak-marker${isSelected ? ' is-selected' : ''}`}
                    type="button"
                    title={`${marker.name}${marker.detail ? ` · ${marker.detail}` : ''}`}
                    aria-label={`${t(featureType)}: ${marker.name}${marker.detail ? ` · ${marker.detail}` : ''}`}
                    aria-expanded={isSelected}
                    onClick={(event) => {
                      event.stopPropagation()
                      openPhysicalFeatureDetails(marker)
                    }}
                  >
                    <span aria-hidden="true">▲</span>
                    {mapZoom >= 4.5 && (
                      <span className="map-mountain-peak-name">{marker.name}</span>
                    )}
                  </button>
                )}
                {isSelected && selectedPhysicalFeature && (
                  <section
                    className={`map-resource-detail-popup map-physical-detail-popup open-${selectedPhysicalFeature.popupSide} align-${selectedPhysicalFeature.popupVertical}`}
                    role="dialog"
                    aria-label={`${t(featureType)} — ${marker.name}`}
                    onClick={(event) => event.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="map-resource-popup-close"
                      aria-label={t('Fermer')}
                      onClick={(event) => {
                        event.stopPropagation()
                        setSelectedPhysicalFeature(null)
                      }}
                    >
                      ×
                    </button>
                    <span className="map-resource-popup-territory">{t(featureType)}</span>
                    <strong>{marker.name}</strong>
                    <div className="map-physical-detail-facts">
                      {marker.kind === 'mountain' && (
                        <div>
                          <span>{t('Altitude')}</span>
                          <strong>{marker.detail ?? 'ND'}</strong>
                        </div>
                      )}
                      {marker.kind === 'range' &&
                        rangeFacts.map(([label, value]) => (
                          <div key={label}>
                            <span>{label}</span>
                            <strong>{value}</strong>
                          </div>
                        ))}
                      {marker.kind === 'river' && (
                        <RiverWaterDetails
                          facts={getRiverWaterFacts(marker.name, [
                            marker.nameEn ?? '',
                            marker.nameEs ?? ''
                          ])}
                          onShowDetails={() =>
                            setWaterFeatureDetail({
                              type: 'river',
                              name: marker.name,
                              facts: getRiverWaterFacts(marker.name, [
                                marker.nameEn ?? '',
                                marker.nameEs ?? ''
                              ]),
                              territoryName: selectedPhysicalFeature.territoryName,
                              coordinates: {
                                latitude: marker.latitude,
                                longitude: marker.longitude
                              }
                            })
                          }
                        />
                      )}
                      <div>
                        <span>{t('Pays ou territoire')}</span>
                        <strong>{selectedPhysicalFeature.territoryName ?? 'ND'}</strong>
                      </div>
                      <div>
                        <span>{t('Coordonnées')}</span>
                        <strong>
                          {marker.latitude.toLocaleString(language, { maximumFractionDigits: 3 })}°,{' '}
                          {marker.longitude.toLocaleString(language, { maximumFractionDigits: 3 })}°
                        </strong>
                      </div>
                    </div>
                  </section>
                )}
              </div>
            </Marker>
          )
        })}

        {showResources && density.resources > 0 && mapInstance && (
          <MapResourceOverlay
            map={mapInstance}
            labels={labelsForMap}
            zoom={mapZoom}
            revision={resourceOverlayRevision}
            maxItems={density.resources}
            opacity={layerAlpha('resources')}
            overlayZIndex={layerStackAlpha('resources')}
          />
        )}

        {showSelectionFeedback && activeClickMarker && (
          <Marker
            key={activeClickMarker.id}
            longitude={activeClickMarker.longitude}
            latitude={activeClickMarker.latitude}
            anchor="center"
            style={{ pointerEvents: 'none' }}
          >
            <div className="map-selection-marker" aria-hidden="true">
              <span className="map-selection-marker-ripple" />
              <span className="map-selection-marker-dot" />
            </div>
          </Marker>
        )}

        {activeProximityMarker && (
          <Marker
            key={`proximity-${activeProximityMarker.id}`}
            longitude={activeProximityMarker.longitude}
            latitude={activeProximityMarker.latitude}
            anchor="center"
            style={{ pointerEvents: 'none' }}
          >
            <div className="map-proximity-marker-anchor" aria-hidden="true">
              <span
                className="map-proximity-score"
                style={
                  {
                    '--score-hue': `${activeProximityMarker.proximity.score * 1.2}deg`
                  } as CSSProperties
                }
              >
                {activeProximityMarker.proximity.score}%
                {activeProximityMarker.proximity.distanceKm !== null && (
                  <> · {activeProximityMarker.proximity.distanceKm.toLocaleString(language)} km</>
                )}
              </span>
            </div>
          </Marker>
        )}

        {displayedOpacityMaskCollections.map(({ mask, data }) => {
          const targetLayerId = getOpacityMaskTarget(mask)
          const targetLayerVisible = targetLayerId !== null && isManagedLayerVisible(targetLayerId)
          return (
            <Source key={mask.id} id={`opacity-mask-source-${mask.id}`} type="geojson" data={data}>
              <Layer
                id={`opacity-mask-layer-${mask.id}`}
                type="fill"
                layout={{
                  visibility:
                    mask.enabled !== false &&
                    targetLayerVisible &&
                    targetLayerId !== null &&
                    !rendersMaskAsLayerTransparency(targetLayerId)
                      ? 'visible'
                      : 'none'
                }}
                paint={{
                  'fill-color': mapBackgroundColor,
                  'fill-opacity': 1 - Math.max(0, Math.min(100, mask.opacity)) / 100,
                  'fill-antialias': false
                }}
              />
              <Layer
                id={`opacity-mask-outline-${mask.id}`}
                type="line"
                layout={{
                  visibility:
                    visibleOpacityMaskHandleIds.has(mask.id) && targetLayerVisible
                      ? 'visible'
                      : 'none'
                }}
                paint={{
                  'line-color': isMinimalSkin ? '#9b6b2f' : '#f0c674',
                  'line-width': 2,
                  'line-opacity': 0.95
                }}
              />
            </Source>
          )
        })}

        {opacityMaskPlacementPreview && (
          <Source
            id="opacity-mask-placement-preview-source"
            type="geojson"
            data={opacityMaskPlacementPreview.data}
          >
            <Layer
              id="opacity-mask-placement-preview-fill"
              type="fill"
              paint={{
                'fill-color': '#68c7ff',
                'fill-opacity': 0.2,
                'fill-antialias': false
              }}
            />
            <Layer
              id="opacity-mask-placement-preview-outline"
              type="line"
              paint={{
                'line-color': '#e9f7ff',
                'line-width': 2.5,
                'line-opacity': 0.98
              }}
            />
          </Source>
        )}

        <Source
          id="small-country-selection-markers"
          type="geojson"
          data={smallCountryHighlightMarkers}
        >
          <Layer
            id="small-country-locator-hit-area"
            type="circle"
            paint={{
              'circle-radius': 8,
              'circle-color': '#ffffff',
              'circle-opacity': 0.01,
              'circle-stroke-width': 0
            }}
          />
          <Layer
            id="small-country-locator-points"
            type="circle"
            paint={{
              'circle-radius': 3.1,
              'circle-color': isMinimalSkin ? '#8a622d' : isMatrixSkin ? '#36ff72' : '#54bbf4',
              'circle-stroke-color': isMinimalSkin ? '#f6f2e9' : '#101820',
              'circle-stroke-width': 1,
              'circle-opacity': 0.96,
              'circle-stroke-opacity': 0.95
            }}
          />
          <Layer
            id="small-country-selection-highlight"
            type="circle"
            filter={
              [
                'any',
                ...selectedFeatureExpressions,
                ...hoveredFeatureExpressions
              ] as unknown as FilterSpecification
            }
            paint={{
              'circle-radius': [
                'interpolate',
                ['linear'],
                ['zoom'],
                0,
                [
                  'case',
                  ['any', ...selectedFeatureExpressions],
                  12,
                  ['any', ...hoveredFeatureExpressions],
                  10,
                  3.5
                ],
                5,
                [
                  'case',
                  ['any', ...selectedFeatureExpressions],
                  12,
                  ['any', ...hoveredFeatureExpressions],
                  10,
                  5
                ],
                8,
                [
                  'case',
                  ['any', ...selectedFeatureExpressions],
                  10,
                  ['any', ...hoveredFeatureExpressions],
                  8,
                  0
                ],
                12,
                [
                  'case',
                  ['any', ...selectedFeatureExpressions],
                  8,
                  ['any', ...hoveredFeatureExpressions],
                  6,
                  0
                ]
              ] as NonNullable<CircleLayerSpecification['paint']>['circle-radius'],
              'circle-color': [
                'case',
                ['any', ...selectedFeatureExpressions],
                isMinimalSkin ? '#20201d' : isMatrixSkin ? '#00d957' : '#e5a63b',
                ['any', ...hoveredFeatureExpressions],
                isMinimalSkin ? '#e8b856' : isMatrixSkin ? '#39de6f' : '#7dc9ff',
                mapBackgroundColor
              ] as NonNullable<CircleLayerSpecification['paint']>['circle-color'],
              'circle-stroke-color': isMinimalSkin
                ? '#fffdf8'
                : isMatrixSkin
                  ? '#39de6f'
                  : '#7dc9ff',
              'circle-stroke-width': [
                'case',
                ['any', ...selectedFeatureExpressions, ...hoveredFeatureExpressions],
                2,
                1.6
              ] as NonNullable<CircleLayerSpecification['paint']>['circle-stroke-width'],
              'circle-opacity': [
                'interpolate',
                ['linear'],
                ['zoom'],
                0,
                [
                  'case',
                  ['any', ...selectedFeatureExpressions, ...hoveredFeatureExpressions],
                  1,
                  0.85
                ],
                4.9,
                [
                  'case',
                  ['any', ...selectedFeatureExpressions, ...hoveredFeatureExpressions],
                  1,
                  0.85
                ],
                5,
                ['case', ['any', ...selectedFeatureExpressions, ...hoveredFeatureExpressions], 1, 0]
              ] as NonNullable<CircleLayerSpecification['paint']>['circle-opacity'],
              'circle-stroke-opacity': [
                'interpolate',
                ['linear'],
                ['zoom'],
                0,
                [
                  'case',
                  ['any', ...selectedFeatureExpressions, ...hoveredFeatureExpressions],
                  1,
                  0.9
                ],
                4.9,
                [
                  'case',
                  ['any', ...selectedFeatureExpressions, ...hoveredFeatureExpressions],
                  1,
                  0.9
                ],
                5,
                ['case', ['any', ...selectedFeatureExpressions, ...hoveredFeatureExpressions], 1, 0]
              ] as NonNullable<CircleLayerSpecification['paint']>['circle-stroke-opacity']
            }}
          />
        </Source>

        {visibleOpacityMaskHandleIds.size > 0 &&
          opacityMasks
            .filter((mask) => {
              const targetLayerId = getOpacityMaskTarget(mask)
              return (
                visibleOpacityMaskHandleIds.has(mask.id) &&
                targetLayerId !== null &&
                isManagedLayerVisible(targetLayerId)
              )
            })
            .flatMap((baseMask) => {
              const mask =
                opacityMaskPreview?.maskId === baseMask.id
                  ? { ...baseMask, ...opacityMaskPreview.patch }
                  : baseMask
              return getOpacityMaskHandles(mask).map((handle) => (
                <Marker
                  key={`opacity-mask-handle-${mask.id}-${handle.kind}`}
                  longitude={handle.longitude}
                  latitude={handle.latitude}
                  anchor="center"
                  style={{ zIndex: 30000 }}
                >
                  <button
                    type="button"
                    data-mask-id={mask.id}
                    className={`map-opacity-mask-handle is-${handle.kind}`}
                    aria-label={t(
                      handle.kind === 'center'
                        ? 'Déplacer le centre du masque'
                        : handle.kind === 'radius'
                          ? 'Modifier le rayon'
                          : handle.kind === 'width'
                            ? 'Modifier la largeur'
                            : 'Modifier la hauteur'
                    )}
                    title={t(
                      handle.kind === 'center'
                        ? 'Déplacer le centre du masque'
                        : handle.kind === 'radius'
                          ? 'Modifier le rayon'
                          : handle.kind === 'width'
                            ? 'Modifier la largeur'
                            : 'Modifier la hauteur'
                    )}
                    onClick={(event) => event.stopPropagation()}
                    aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
                    onKeyDown={(event) => {
                      const keyMovement: Record<string, [number, number]> = {
                        ArrowLeft: [-1, 0],
                        ArrowRight: [1, 0],
                        ArrowUp: [0, -1],
                        ArrowDown: [0, 1]
                      }
                      const movement = keyMovement[event.key]
                      if (!movement || !mapInstance) return
                      event.preventDefault()
                      event.stopPropagation()
                      const distance = event.shiftKey ? 10 : 2
                      const handlePoint = mapInstance.project([handle.longitude, handle.latitude])
                      const location = mapInstance.unproject([
                        handlePoint.x + movement[0] * distance,
                        handlePoint.y + movement[1] * distance
                      ])
                      const patch = getOpacityMaskHandlePatch(baseMask, handle, [
                        location.lng,
                        location.lat
                      ])
                      if (patch) onOpacityMaskGeometryChange?.(baseMask.id, patch)
                    }}
                    onPointerDown={(event) =>
                      handleOpacityMaskHandlePointerDown(baseMask, handle, event)
                    }
                    onPointerMove={handleOpacityMaskHandlePointerMove}
                    onPointerUp={finishOpacityMaskHandleDrag}
                    onPointerCancel={finishOpacityMaskHandleDrag}
                    onPointerEnter={() => setHoveredOpacityMaskHandleId(mask.id)}
                    onPointerLeave={() => setHoveredOpacityMaskHandleId(null)}
                  ></button>
                </Marker>
              ))
            })}
        {isMeasurementActive && (
          <>
            {measurementBoxData && (
              <Source id="measurement-box-selection" type="geojson" data={measurementBoxData}>
                <Layer
                  id="measurement-box-selection-fill"
                  type="fill"
                  paint={{
                    'fill-color': isMatrixSkin ? '#00eaff' : isMinimalSkin ? '#b33124' : '#65a9ff',
                    'fill-opacity': 0.12
                  }}
                />
                <Layer
                  id="measurement-box-selection-outline"
                  type="line"
                  paint={{
                    'line-color': isMatrixSkin ? '#00eaff' : isMinimalSkin ? '#b33124' : '#65a9ff',
                    'line-width': 1.5,
                    'line-opacity': 0.8
                  }}
                />
              </Source>
            )}
            <Source id="measurement-lines" type="geojson" data={measurementLineData}>
              <Layer
                id="measurement-path-line"
                type="line"
                filter={['==', ['get', 'role'], 'path'] as FilterSpecification}
                layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                paint={{
                  'line-color': isMatrixSkin ? '#66ff91' : isMinimalSkin ? '#8c541c' : '#ffd166',
                  'line-width': 2.5,
                  'line-opacity': 0.95
                }}
              />
              <Layer
                id="measurement-selected-line"
                type="line"
                filter={['==', ['get', 'role'], 'selected'] as FilterSpecification}
                layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                paint={{
                  'line-color': isMatrixSkin ? '#00eaff' : isMinimalSkin ? '#b33124' : '#ff7b54',
                  'line-width': 5,
                  'line-opacity': 0.95
                }}
              />
              <Layer
                id="measurement-preview-line"
                type="line"
                filter={['==', ['get', 'role'], 'preview'] as FilterSpecification}
                layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                paint={{
                  'line-color': isMatrixSkin ? '#66ff91' : isMinimalSkin ? '#8c541c' : '#ffd166',
                  'line-width': 2,
                  'line-opacity': 0.8,
                  'line-dasharray': [1.5, 1.5]
                }}
              />
            </Source>
            <Source id="measurement-points" type="geojson" data={measurementPointData}>
              <Layer
                id="measurement-point-circles"
                type="circle"
                paint={{
                  'circle-radius': ['case', ['get', 'selected'], 8, ['get', 'snapped'], 10, 6],
                  'circle-color': [
                    'case',
                    ['get', 'selected'],
                    isMatrixSkin ? '#00eaff' : '#ff7b54',
                    ['get', 'first'],
                    isMatrixSkin ? '#66ff91' : '#ffffff',
                    isMinimalSkin ? '#8c541c' : '#ffd166'
                  ],
                  'circle-stroke-color': [
                    'case',
                    ['get', 'snapped'],
                    '#ff7b54',
                    isMatrixSkin ? '#010803' : isMinimalSkin ? '#fffdf8' : '#17212b'
                  ],
                  'circle-stroke-width': ['case', ['get', 'snapped'], 3, 2]
                }}
              />
              <Layer
                id="measurement-point-labels"
                type="symbol"
                layout={{
                  'text-field': ['get', 'label'],
                  'text-font': ['Open Sans Bold'],
                  'text-size': 11,
                  'text-offset': [0, -1.25],
                  'text-allow-overlap': true
                }}
                paint={{
                  'text-color': isMinimalSkin ? '#33291f' : '#ffffff',
                  'text-halo-color': isMatrixSkin ? '#010803' : '#17212b',
                  'text-halo-width': 1.5
                }}
              />
            </Source>
          </>
        )}
      </Map>

      {cameraOrbitMode && (
        <div className="map-camera-construction-notice" role="status" aria-live="polite">
          {t('Ce mode caméra est encore en construction.')}
        </div>
      )}

      {opacityMaskPlacement && (
        <div className="map-opacity-mask-placement-status" role="status" aria-live="polite">
          <span>
            {opacityMaskPlacementKind === 'country' || opacityMaskPlacementKind === 'continent'
              ? opacityMaskMultiSelectionActive
                ? t('⌘-clique sur les territoires à ajouter ou retirer, puis valide avec la coche.')
                : t(
                    'Clique sur un territoire pour le choisir, ou maintiens ⌘ ou Ctrl pour en sélectionner plusieurs.'
                  )
              : t('Clique sur la carte pour placer le centre du masque.')}
            {bindings['map.placeMaskAtCenter'] && (
              <>
                {' '}
                {t('Placer un masque au centre de la carte')}{' '}
                <kbd>{formatShortcutBinding(bindings['map.placeMaskAtCenter'])}</kbd>
              </>
            )}
            {opacityMaskSelectionCount > 0 && bindings['map.confirmMaskSelection'] && (
              <>
                {' '}
                {t('Confirmer les territoires du masque')}{' '}
                <kbd>{formatShortcutBinding(bindings['map.confirmMaskSelection'])}</kbd>
              </>
            )}
          </span>
          <kbd>Esc</kbd>
        </div>
      )}

      {opacityMaskPlacement && opacityMaskMultiSelectionActive && opacityMaskSelectionCount > 0 && (
        <div className="map-comparison-actions map-opacity-mask-selection-actions">
          <button
            className="map-comparison-action"
            type="button"
            data-shortcut-action="map.confirmMaskSelection"
            title={t('Valider les territoires sélectionnés pour le masque')}
            aria-label={`${t('Valider la sélection du masque')} (${opacityMaskSelectionCount})`}
            onClick={onOpacityMaskSelectionConfirm}
          >
            {t('Valider la sélection')} <span>{opacityMaskSelectionCount}</span>
            <span aria-hidden="true">✓</span>
          </button>
        </div>
      )}

      {showFlagTerritories && density.flags > 0 && mapInstance && (
        <MapFlagOverlay
          map={mapInstance}
          globeMode={(globeMode || cameraOrbitMode) && mapZoom < GLOBE_TRANSITION_START_ZOOM}
          revision={mapViewRevision}
          zoom={mapZoom}
          world110m={world110mFlagMap}
          world50m={world50mFlagMap}
          world10m={world10mFlagMap}
          labels={labelsForMap}
          maxFlags={density.flags}
          maxLabels={density.labels}
          showBorders={showBorders}
          showLabels={showLabels}
          selectedEntityIds={mapOverlaySelectedEntityIds}
          selectedSourceFeatureId={selectedSourceFeatureId}
          selectedSourceFeatureIds={[
            ...comparisonSelectedSourceFeatureIds,
            ...selectedAlpha2SourceFeatureIds
          ]}
          hoveredCountry={hoveredCountry}
          quizTargetFeatureId={quizTargetFeatureId}
          selectionBoundaryOpacity={selectionBoundaryOpacity}
          flagOpacity={imageLayerActive ? 0.3 : 1}
          overlayOpacity={layerAlpha('flags')}
          overlayZIndex={layerStackAlpha('flags')}
          realLayerActive={imageLayerActive}
          wrongAnswerTarget={activeWrongAnswerTarget}
        />
      )}

      {(drawingTool !== null || drawingStrokes.length > 0) && mapInstance && (
        <svg
          className="map-drawing-overlay"
          viewBox={`0 0 ${mapInstance.getCanvas().clientWidth} ${mapInstance.getCanvas().clientHeight}`}
          style={{ pointerEvents: drawingTool && drawingTool !== 'pan' ? 'auto' : 'none' }}
          onPointerDown={handleDrawingPointerDown}
          onPointerMove={handleDrawingPointerMove}
          onPointerUp={handleDrawingPointerUp}
          onPointerCancel={handleDrawingPointerUp}
        >
          {drawingTool && drawingTool !== 'pan' && (
            <rect
              x="0"
              y="0"
              width={mapInstance.getCanvas().clientWidth}
              height={mapInstance.getCanvas().clientHeight}
              fill="transparent"
            />
          )}
          {drawingStrokes.map((stroke, index) => {
            if (!stroke.length) return null
            const path = stroke
              .map((coordinate, pointIndex) => {
                const point = mapInstance.project(coordinate)
                return `${pointIndex === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`
              })
              .join(' ')
            return (
              <path
                key={`drawn-border-${index}`}
                d={path}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )
          })}
        </svg>
      )}

      {perspectiveSelection.length > 0 && mapInstance && (
        <svg
          className="perspective-correction-overlay perspective-selection-overlay"
          viewBox={`0 0 ${mapInstance.getCanvas().clientWidth} ${mapInstance.getCanvas().clientHeight}`}
          aria-hidden="true"
        >
          {perspectiveSelection.map((member) => (
            <path
              key={member.id}
              className="perspective-selection-path"
              d={getPerspectiveSelectionPath(member.geometry, mapInstance)}
              fillRule="evenodd"
            />
          ))}
        </svg>
      )}

      {perspectiveSelectionBox && mapInstance && (
        <svg
          className="perspective-correction-overlay perspective-selection-box-overlay"
          viewBox={`0 0 ${mapInstance.getCanvas().clientWidth} ${mapInstance.getCanvas().clientHeight}`}
          aria-hidden="true"
        >
          <rect
            x={Math.min(perspectiveSelectionBox.start.x, perspectiveSelectionBox.pointer.x)}
            y={Math.min(perspectiveSelectionBox.start.y, perspectiveSelectionBox.pointer.y)}
            width={Math.abs(perspectiveSelectionBox.pointer.x - perspectiveSelectionBox.start.x)}
            height={Math.abs(perspectiveSelectionBox.pointer.y - perspectiveSelectionBox.start.y)}
          />
        </svg>
      )}

      {perspectiveDrag && mapInstance && (
        <svg
          className="perspective-correction-overlay"
          viewBox={`0 0 ${mapInstance.getCanvas().clientWidth} ${mapInstance.getCanvas().clientHeight}`}
          aria-hidden="true"
        >
          <title>{`${perspectiveDrag.name} — ${t('Perspective corrigée')}`}</title>
          <path
            d={getPerspectiveGhostPath(
              perspectiveDrag.members.map((member) => member.geometry),
              mapInstance,
              perspectiveDrag
            )}
            fillRule="evenodd"
          />
        </svg>
      )}

      {perspectiveAreaComparisonPanel &&
        (perspectiveComparisonPortal
          ? createPortal(perspectiveAreaComparisonPanel, perspectiveComparisonPortal)
          : perspectiveAreaComparisonPanel)}

      {comparisonSelectedCountries.length > 0 && onCompareCountries && (
        <div className="map-comparison-actions">
          <button
            className="map-comparison-action"
            type="button"
            title={t('Ouvrir le comparateur avec les pays sélectionnés')}
            aria-label={`${t('Ouvrir le comparateur avec les pays sélectionnés')} (${comparisonSelectedCountries.length})`}
            onClick={() =>
              onCompareCountries(comparisonSelectedCountries.map((country) => country.alpha2))
            }
          >
            {t('Comparer')} <span>{comparisonSelectedCountries.length}</span>
            <span aria-hidden="true">→</span>
          </button>
          <button
            className="map-comparison-clear"
            type="button"
            title={t('Annuler la sélection de comparaison')}
            aria-label={t('Annuler la sélection de comparaison')}
            onClick={(event) => {
              event.stopPropagation()
              if (isComparisonSelectionControlled) {
                onComparisonSelectionChange?.([])
              } else {
                setInternalComparisonSelectedCountries([])
              }
              setPerspectiveEntrySelection([])
              setSelectionBoundaryResetKey(null)
              setClickMarker(null)
              clearMapProximityFeedback()
              setWrongAnswerTarget(null)
              updateInteractionState({
                selectedEntityIds: [],
                selectedSourceFeatureId: null,
                searchIsOpen: false,
                searchQuery: '',
                selectionSource: null
              })
              onCountryDeselected?.()
            }}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      )}

      <div className="map-top-toolbar">
        <div className="map-controls world-map-controls" aria-label={t('Contrôles de la carte')}>
          {measurementToolAvailable && (
            <button
              className={`map-control-button map-measurement-toggle${measurementActive ? ' is-active' : ''}`}
              data-shortcut-action="map.toggleMeasurement"
              type="button"
              title={t(
                measurementActive ? 'Désactiver la mesure' : 'Mesurer des distances et des surfaces'
              )}
              aria-label={t(
                measurementActive ? 'Désactiver la mesure' : 'Mesurer des distances et des surfaces'
              )}
              aria-pressed={measurementActive}
              onClick={toggleMeasurementTool}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3.5 17.5 17.5 3.5l3 3-14 14z" />
                <path d="m13.5 7.5 3 3m-6 0 2 2m-5 1 3 3m-6-1 2 2" />
              </svg>
            </button>
          )}
          <button
            className="map-control-button map-projection-control"
            type="button"
            data-shortcut-action="map.toggleGlobe"
            title={t(globeMode || cameraOrbitMode ? 'Passer au plan' : 'Passer au globe')}
            aria-label={t(globeMode || cameraOrbitMode ? 'Passer au plan' : 'Passer au globe')}
            aria-pressed={globeMode || cameraOrbitMode}
            onClick={toggleMapProjection}
          >
            {globeMode || cameraOrbitMode ? (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="4" width="18" height="16" rx="1.5" />
                <path d="M3 9h18M3 15h18M9 4v16M15 4v16" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M3.5 12h17M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18M5.5 6.5a14 14 0 0 0 13 11M18.5 6.5a14 14 0 0 1-13 11" />
              </svg>
            )}
          </button>
          <WorldMapCameraControls
            allowCameraOrbit={allowCameraOrbit}
            cameraOrbitMode={cameraOrbitMode}
            cameraFreeMode={cameraFreeMode}
            cameraPanMode={cameraPanMode}
            cameraControlsOpen={cameraControlsOpen}
            cameraRotation={cameraRotation}
            onToggleOrbit={toggleCameraOrbitMode}
            onToggleControls={toggleCameraControls}
            onTogglePanMode={() => setCameraPanMode((active) => !active)}
            onResetAnchor={resetCameraAnchorToEarthCenter}
            onChangeAxis={changeCameraAxis}
          />
          {!globeMode && !cameraOrbitMode && (
            <button
              className={`map-control-button map-perspective-control${perspectiveCorrectionEnabled ? ' is-active' : ''}`}
              type="button"
              title={t('Perspective corrigée')}
              aria-label={t('Perspective corrigée')}
              aria-pressed={perspectiveCorrectionEnabled}
              onClick={() => {
                if (perspectiveCorrectionEnabled) resetPerspectiveCorrection()
                else enablePerspectiveCorrection()
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3.5 5.5h7v13h-7zM13.5 8h7v8h-7z" />
                <path d="M10.5 8.5h3M10.5 15.5h3" />
              </svg>
            </button>
          )}
          <button
            className="map-control-button"
            type="button"
            title={t('Vue mondiale')}
            aria-label={t('Revenir à la vue mondiale')}
            onClick={() =>
              mapRef.current?.getMap().easeTo({
                center: [0, 0],
                zoom: WORLD_BASE_ZOOM,
                duration: 450
              })
            }
          >
            ◎
          </button>
          {(quizTargetFeatureId !== null || quizTargetFeatureIds.length > 0) &&
            savedQuizTargetView?.key === currentQuizTargetViewKey && (
              <button
                className="map-control-button map-projection-control"
                type="button"
                title={t('Revenir à la vue de la question')}
                aria-label={t('Revenir à la vue de la question')}
                onClick={() => {
                  const view = savedQuizTargetViewRef.current
                  if (!view || view.key !== currentQuizTargetViewKey) return
                  mapRef.current?.getMap().easeTo({
                    center: view.center,
                    zoom: view.zoom,
                    duration: 450
                  })
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="6.5" />
                  <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
                </svg>
              </button>
            )}
          <button
            className="map-control-button"
            type="button"
            data-shortcut-action="map.zoomIn"
            title={t('Zoom avant')}
            aria-label={t('Zoom avant')}
            onClick={() => mapRef.current?.getMap().zoomIn({ duration: 250 })}
          >
            +
          </button>
          <button
            className="map-control-button"
            type="button"
            data-shortcut-action="map.zoomOut"
            title={t('Zoom arrière')}
            aria-label={t('Zoom arrière')}
            onClick={() => mapRef.current?.getMap().zoomOut({ duration: 250 })}
          >
            −
          </button>
        </div>

        <div className="map-help" ref={mapHelpRef}>
          <button
            className="map-help-trigger"
            type="button"
            aria-label={t('Astuces de la carte')}
            aria-expanded={mapHelpOpen}
            aria-controls="map-help-popover"
            title={t('Astuces de la carte')}
            onClick={() => setMapHelpOpen((open) => !open)}
          >
            ?
          </button>
          {mapHelpOpen && (
            <section
              className="map-help-popover"
              id="map-help-popover"
              role="dialog"
              aria-labelledby="map-help-heading"
            >
              <header>
                <h2 id="map-help-heading">{t('Conseils pour sélectionner les territoires')}</h2>
                <button
                  type="button"
                  aria-label={t('Fermer')}
                  onClick={() => setMapHelpOpen(false)}
                >
                  ×
                </button>
              </header>
              <article>
                <h3>{t('Loupe')}</h3>
                <p>
                  {t(
                    'Maintiens Maj pour activer la loupe. Le viseur central correspond au point de survol et de sélection. Le défilement vertical règle le zoom ; le défilement horizontal à deux doigts règle la taille de la loupe.'
                  )}
                </p>
              </article>
              {measurementToolAvailable && (
                <article>
                  <h3>{t('Mesurer une distance ou une surface')}</h3>
                  <p>
                    {t(
                      'Active la règle puis clique sur la carte pour placer les points. Un clic sur un point existant le sélectionne seul. Maintiens Option et clique sur d’autres points pour les ajouter ou les retirer de la sélection. Dès que trois points sont posés, approche le premier pour fermer le polygone et afficher son aire.'
                    )}
                  </p>
                </article>
              )}
              {measurementToolAvailable && (
                <article>
                  <h3>{t('Raccourcis de la règle')}</h3>
                  <ul className="map-help-shortcuts">
                    <li>
                      <span>{t('Activer ou désactiver la règle')}</span>
                      <kbd>{formatShortcutBinding(bindings['map.toggleMeasurement'])}</kbd>
                    </li>
                    <li>
                      <span>{t('Sélectionner ou désélectionner un point par clic')}</span>
                      <kbd>{formatShortcutBinding(bindings['map.measurement.selectPoint'])}</kbd>
                    </li>
                    <li>
                      <span>{t('Étendre la sélection jusqu’au point cliqué')}</span>
                      <kbd>
                        {formatShortcutBinding(bindings['map.measurement.extendSelection'])}
                      </kbd>
                    </li>
                    <li>
                      <span>{t('Sélectionner les points dans un rectangle')}</span>
                      <kbd>{formatShortcutBinding(bindings['map.measurement.boxSelection'])}</kbd>
                    </li>
                    <li>
                      <span>{t('Supprimer les points sélectionnés')}</span>
                      <kbd>
                        {formatShortcutBinding(bindings['map.measurement.deleteSelection'])}
                      </kbd>
                    </li>
                  </ul>
                </article>
              )}
              <article>
                <h3>{t('Petits pays et îles')}</h3>
                <p>
                  {t(
                    'Pour un petit pays insulaire, essaie de cliquer dans la mer juste à côté de ses terres. La zone de sélection est élargie autour des îles. Pour un archipel, vise l’île la plus proche. Les grandes terres voisines restent prioritaires à l’intérieur de leurs frontières.'
                  )}
                </p>
              </article>
              <article>
                <h3>{t('Navigation au clavier')}</h3>
                <p>
                  {t(
                    isMeasurementActive
                      ? 'Avec la règle active, clique sur un point existant pour le sélectionner seul. Option-clic ajoute ou retire des points de la sélection. Deux points sélectionnés mesurent la distance directe ; à partir de trois, la mesure donne leur périmètre. Ctrl + Option étend la sélection jusqu’au point cliqué. Maintiens Commande et fais glisser pour tracer un rectangle de sélection. Fais glisser un point sélectionné pour le déplacer, ou pour déplacer ensemble tous les points sélectionnés ; Delete les supprime. Le parcours des petits territoires reprend quand la règle est désactivée.'
                      : 'Le survol définit le territoire de départ. Les flèches déplacent la présélection et Entrée sélectionne le territoire affiché.'
                  )}
                </p>
                {!isMeasurementActive && (
                  <ul className="map-help-shortcuts">
                    <li>
                      <span>{t('Navigation clavier · voisin direct')}</span>
                      <kbd>{formatShortcutBinding(bindings['map.cycleAdjacentTerritories'])}</kbd>
                    </li>
                    <li>
                      <span>{t('Navigation clavier · petits territoires proches')}</span>
                      <kbd>{formatShortcutBinding(bindings['map.cycleNearbyTerritories'])}</kbd>
                    </li>
                    <li>
                      <span>{t('Navigation clavier · loupe')}</span>
                      <kbd>{formatShortcutBinding(bindings['map.magnifier'])}</kbd>
                    </li>
                  </ul>
                )}
              </article>
              <article>
                <h3>{t('Recherche')}</h3>
                <p>
                  {t(
                    'Cherche un pays, un territoire ou une capitale dans le champ en haut à gauche.'
                  )}
                </p>
              </article>
            </section>
          )}
        </div>

        <div className="map-search">
          <label className="map-search-label" htmlFor="country-search">
            {t('Chercher un pays ou une capitale')}
          </label>
          <div className="map-search-input-row">
            <span aria-hidden="true" className="map-search-icon">
              ⌕
            </span>
            <input
              id="country-search"
              className="map-search-input"
              type="search"
              placeholder={t('Ex. France, Paris, Canada…')}
              autoComplete="off"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={searchIsOpen && searchQuery.trim().length > 0}
              aria-controls="country-search-results"
              value={searchQuery}
              onChange={(event) => {
                updateInteractionState({
                  searchQuery: event.target.value,
                  searchIsOpen: true,
                  selectedEntityIds: [],
                  selectedSourceFeatureId: null,
                  selectionSource: null,
                  selectedSearchKind: null
                })
                onCountryDeselected?.()
              }}
              onFocus={() => updateInteractionState({ searchIsOpen: true })}
              onKeyDown={(event) => {
                if (event.key === 'Escape') updateInteractionState({ searchIsOpen: false })
                if (event.key === 'Enter' && searchResults[0]) {
                  event.preventDefault()
                  selectSearchResult(searchResults[0])
                }
              }}
            />
            {searchQuery && (
              <button
                className="map-search-clear"
                type="button"
                aria-label={t('Effacer la recherche et la sélection')}
                onClick={() => {
                  updateInteractionState({
                    searchQuery: '',
                    searchIsOpen: false,
                    selectedEntityIds: [],
                    selectedSourceFeatureId: null,
                    selectionSource: null,
                    selectedSearchKind: null
                  })
                  onCountryDeselected?.()
                }}
              >
                ×
              </button>
            )}
            {selectedSearchCapital && (
              <span
                className="map-search-selected-capital-icon"
                title={`${t('Capitale de')} ${selectedSearchCapital.country.displayName}`}
                aria-label={`${t('Capitale de')} ${selectedSearchCapital.country.displayName}`}
                role="img"
              >
                🏙️
              </span>
            )}
            {selectedSearchCountry?.alpha2 && (
              <img
                className="map-search-selected-flag"
                src={getFlagImageSource(selectedSearchCountry.alpha2)}
                alt={`${t('Drapeau de')} ${selectedSearchCountry.displayName}`}
              />
            )}
          </div>
          {searchIsOpen && searchQuery.trim() && (
            <div
              id="country-search-results"
              className="map-search-results"
              role="listbox"
              aria-label={t('Résultats de recherche')}
            >
              {searchResults.length ? (
                searchResults.map((country) => (
                  <button
                    key={
                      country.kind === 'capital'
                        ? `capital:${country.country.sourceFeatureId}:${country.displayName}`
                        : `country:${country.sourceFeatureId}:${country.displayName}`
                    }
                    type="button"
                    className="map-search-result"
                    data-result-kind={country.kind}
                    role="option"
                    aria-selected={false}
                    onClick={() => selectSearchResult(country)}
                  >
                    {country.kind === 'capital' ? (
                      <>
                        <span className="map-search-result-capital-icon" aria-hidden="true">
                          🏙️
                        </span>
                        <span className="map-search-result-copy">
                          <span>{country.displayName}</span>
                          <small>
                            {t('Capitale de')} {country.country.displayName}
                          </small>
                        </span>
                      </>
                    ) : (
                      <>
                        <span>{country.displayName}</span>
                        {country.alpha2 && (
                          <img
                            className="map-search-result-flag"
                            src={getFlagImageSource(country.alpha2)}
                            alt=""
                          />
                        )}
                      </>
                    )}
                  </button>
                ))
              ) : (
                <div className="map-search-empty">{t('Aucun pays ni capitale trouvé')}</div>
              )}
            </div>
          )}
        </div>
      </div>
      {isMeasurementActive && (
        <MapMeasurementPanel
          cursor={measurementCursor}
          points={measurementPoints}
          distanceMeters={measurementDistance}
          selectedDistanceMeters={measurementSelectionDistance}
          areaSquareMeters={measurementArea}
          selectedAreaSquareMeters={measurementSelectionArea}
          selectedPointIndexes={selectedMeasurementPoints}
          distanceUnit={measurementDistanceUnit}
          areaUnit={measurementAreaUnit}
          onDistanceUnitChange={setMeasurementDistanceUnit}
          onAreaUnitChange={setMeasurementAreaUnit}
          onClearSelection={() => {
            setSelectedMeasurementPoints([])
            measurementLastSelectedIndexRef.current = null
          }}
          onClearPath={() => {
            setMeasurementPoints([])
            setMeasurementClosed(false)
            setSelectedMeasurementPoints([])
            measurementLastSelectedIndexRef.current = null
            setMeasurementCursor(null)
          }}
          formatCoordinate={formatMapCoordinate}
          formatNumber={formatMeasurementNumber}
          translate={t}
        />
      )}
      {mapMagnifier && (
        <MapMagnifier
          center={mapMagnifier.center}
          zoom={mapMagnifier.zoom}
          position={mapMagnifier.position}
          size={mapMagnifier.size}
          zoomScale={2 ** (mapMagnifier.zoom - (mapInstance?.getZoom() ?? mapZoom))}
          onMapReady={handleMagnifierMapReady}
          globeProjection={cameraOrbitMode || (globeMode && mapZoom < GLOBE_TRANSITION_START_ZOOM)}
          bearing={mapInstance?.getBearing() ?? cameraRotation.yaw}
          pitch={mapInstance?.getPitch() ?? cameraRotation.pitch}
          roll={mapInstance?.getRoll() ?? cameraRotation.roll}
          backgroundColor={mapBackgroundColor}
          fillColor={fillColor}
          borderColor={isMinimalSkin ? '#77736b' : isMatrixSkin ? '#176b34' : '#64748b'}
          showBorders={showBorders}
          labelData={showLabels ? labelsForMapDisplay : null}
          labelColor={String(labelPaint['text-color'] ?? '#ffffff')}
          haloColor={String(labelPaint['text-halo-color'] ?? '#101820')}
        />
      )}
      {quizRevealCard && <div className="quiz-reveal-card-anchor">{quizRevealCard}</div>}
      {showCoordinateMarkers && mapInstance && (
        <MapCoordinateEdgeMarkers map={mapInstance} language={language} translate={t} />
      )}
      {(pointerCoordinates || isMatrixSkin || mapLoaded) && (
        <div
          className={`map-coordinate-readout${isMatrixSkin ? ' matrix-map-readout' : ''}`}
          aria-live="off"
        >
          {pointerCoordinates ? (
            <>
              <span>
                <i>LAT</i> {formatMapCoordinate(pointerCoordinates.latitude)}°
              </span>
              <span>
                <i>LON</i> {formatMapCoordinate(pointerCoordinates.longitude)}°
              </span>
            </>
          ) : (
            isMatrixSkin && <span className="matrix-map-readout-idle">SURVOLE LA CARTE</span>
          )}
          {mapLoaded && <MapZoomScale map={mapInstance} language={language} />}
          {isMatrixSkin && <small>PROJ {globeMode || cameraOrbitMode ? 'SPHERE' : 'PLAN'}</small>}
        </div>
      )}
      {waterFeatureDetail && (
        <WaterFeatureDetailDialog
          feature={waterFeatureDetail}
          onClose={() => setWaterFeatureDetail(null)}
        />
      )}
    </div>
  )
}

function MapZoomScale({
  map,
  language
}: {
  map: MapLibreMap | null
  language: AppLanguage
}): JSX.Element {
  const [zoom, setZoom] = useState(() => map?.getZoom() ?? worldMapBaseZoom)

  useEffect(() => {
    if (!map) return

    let animationFrame: number | null = null
    const updateZoom = (): void => {
      if (animationFrame !== null) return
      animationFrame = window.requestAnimationFrame(() => {
        animationFrame = null
        setZoom(map.getZoom())
      })
    }

    map.on('zoom', updateZoom)
    updateZoom()

    return () => {
      map.off('zoom', updateZoom)
      if (animationFrame !== null) window.cancelAnimationFrame(animationFrame)
    }
  }, [map])

  const scale = 2 ** (zoom - worldMapBaseZoom)
  return (
    <span className="map-zoom-readout">
      <i>ZOOM</i>{' '}
      {scale.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}×
    </span>
  )
}

function formatMapCoordinate(value: number): string {
  return `${value >= 0 ? '+' : ''}${value.toFixed(4)}`
}

export default WorldMap
