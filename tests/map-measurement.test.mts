import assert from 'node:assert/strict'
import test from 'node:test'

import {
  appendMeasurementPoint,
  convertAreaFromSquareMeters,
  convertDistanceFromMeters,
  findMeasurementSegmentInsertion,
  getMeasurementClickIntent,
  getMeasurementPointIndexesInRect,
  getMeasurementRangeSelection,
  geodesicDistanceMeters,
  isMeasurementRangeSelectionGesture,
  pathLengthMeters,
  selectMeasurementPoint,
  selectedPolygonAreaSquareMeters,
  selectedPathLengthMeters,
  sphericalPolygonAreaSquareMeters,
  splitLineAtAntimeridian,
  toggleSelectedMeasurementPoint,
  type GeographicCoordinate
} from '../src/renderer/src/data/geography/mapMeasurement.ts'
import {
  createMeasurementLineData,
  createMeasurementPointData
} from '../src/renderer/src/components/worldMapMeasurementData.ts'

const equatorialDegree = 111_195

test('la distance géodésique suit le grand cercle et traverse le méridien par le chemin court', (): void => {
  assert.ok(Math.abs(geodesicDistanceMeters([0, 0], [1, 0]) - equatorialDegree) < 150)
  assert.ok(Math.abs(geodesicDistanceMeters([179, 0], [-179, 0]) - 2 * equatorialDegree) < 300)
})

test('la longueur cumulée et la fermeture ajoutent exactement les arêtes du parcours', (): void => {
  const points: GeographicCoordinate[] = [
    [0, 0],
    [1, 0],
    [1, 1]
  ]
  const openLength = pathLengthMeters(points)
  const closedLength = pathLengthMeters(points, true)
  assert.ok(openLength > 200_000 && openLength < 230_000)
  assert.ok(closedLength > openLength)
  assert.ok(
    Math.abs(closedLength - (openLength + geodesicDistanceMeters(points[2], points[0]))) < 0.01
  )
})

test('le tracé ferme au premier dès trois points et ignore les clics fermés', (): void => {
  assert.equal(getMeasurementClickIntent(0, false, false, false), 'add-point')
  assert.equal(getMeasurementClickIntent(2, false, false, true), 'add-point')
  assert.equal(getMeasurementClickIntent(3, false, false, false), 'add-point')
  assert.equal(getMeasurementClickIntent(3, false, false, true), 'close-polygon')
  assert.equal(getMeasurementClickIntent(3, true, false, false), 'ignore')
  assert.equal(getMeasurementClickIntent(3, false, true, true), 'select-point')

  const points: GeographicCoordinate[] = [
    [0, 0],
    [1, 0],
    [1, 1]
  ]
  assert.deepEqual(appendMeasurementPoint(points, [0, 1]), [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1]
  ])
})

test('une aire rectangulaire reste petite lorsqu’elle traverse l’antiméridien', (): void => {
  const points: GeographicCoordinate[] = [
    [179, 0],
    [-179, 0],
    [-179, 1],
    [179, 1]
  ]
  const area = sphericalPolygonAreaSquareMeters(points)
  assert.ok(area > 20_000_000_000 && area < 30_000_000_000)
  assert.equal(selectedPolygonAreaSquareMeters(points, [0, 1, 2, 3]), area)
  assert.equal(
    selectedPolygonAreaSquareMeters(points, [0, 2, 3]),
    sphericalPolygonAreaSquareMeters([points[0], points[2], points[3]])
  )
  assert.equal(selectedPolygonAreaSquareMeters(points, [0, 3]), 0)
})

test('les unités convertissent les distances et aires sans changer les valeurs de référence', (): void => {
  assert.equal(convertDistanceFromMeters(1_000, 'km'), 1)
  assert.equal(convertDistanceFromMeters(1_609.344, 'mi'), 1)
  assert.equal(convertDistanceFromMeters(1, 'mm'), 1_000)
  assert.equal(convertAreaFromSquareMeters(10_000, 'ha'), 1)
  assert.equal(convertAreaFromSquareMeters(4_046.8564224, 'acre'), 1)
})

test('la longueur sélectionnée mesure directement deux points et le périmètre à partir de trois points', (): void => {
  const points: GeographicCoordinate[] = [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0]
  ]
  assert.equal(
    selectedPathLengthMeters(points, [1, 3]),
    geodesicDistanceMeters(points[1], points[3])
  )
  const selectedPerimeter =
    geodesicDistanceMeters(points[1], points[2]) +
    geodesicDistanceMeters(points[2], points[3]) +
    geodesicDistanceMeters(points[3], points[1])
  assert.ok(Math.abs(selectedPathLengthMeters(points, [1, 2, 3]) - selectedPerimeter) < 0.01)
})

test('la sélection par plage ajoute tous les points entre la dernière sélection et la cible', (): void => {
  assert.deepEqual(getMeasurementRangeSelection([3], 3, 6), [3, 4, 5, 6])
  assert.deepEqual(getMeasurementRangeSelection([1, 3], 3, 1), [1, 2, 3])
})

test('Ctrl + Option active la sélection par plage quel que soit l’ordre des modificateurs', (): void => {
  assert.equal(isMeasurementRangeSelectionGesture(true, true), true)
  assert.equal(isMeasurementRangeSelectionGesture(false, true), false)
  assert.equal(isMeasurementRangeSelectionGesture(true, false), false)
  assert.equal(isMeasurementRangeSelectionGesture(false, false, true), true)
})

test('la sélection rectangulaire retient seulement les points à l’intérieur ou sur le bord', (): void => {
  assert.deepEqual(
    getMeasurementPointIndexesInRect(
      [
        { x: 10, y: 10 },
        { x: 50, y: 50 },
        { x: 100, y: 50 },
        { x: 101, y: 50 }
      ],
      { left: 10, top: 10, right: 100, bottom: 50 }
    ),
    [0, 1, 2]
  )
})

test('un clic sur un segment insère un point projeté dans le tracé, y compris sa fermeture', (): void => {
  const openPath = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 }
  ]
  assert.deepEqual(findMeasurementSegmentInsertion(openPath, { x: 50, y: 4 }), {
    insertionIndex: 1,
    point: { x: 50, y: 0 },
    distance: 4
  })
  assert.deepEqual(findMeasurementSegmentInsertion(openPath, { x: 49, y: 51 }, true), {
    insertionIndex: 3,
    point: { x: 50, y: 50 },
    distance: Math.sqrt(2)
  })
  assert.equal(findMeasurementSegmentInsertion(openPath, { x: 50, y: 20 }), null)
})

test('la sélection des points est basculable et les lignes affichées sont coupées à l’antiméridien', (): void => {
  assert.deepEqual(toggleSelectedMeasurementPoint([0, 2], 1), [0, 1, 2])
  assert.deepEqual(toggleSelectedMeasurementPoint([0, 1, 2], 1), [0, 2])
  assert.deepEqual(
    splitLineAtAntimeridian([
      [179, 10],
      [-179, 20]
    ]),
    [
      [
        [179, 10],
        [180, 15]
      ],
      [
        [-180, 15],
        [-179, 20]
      ]
    ]
  )
})

test('le clic simple isole un point et Option-clic ajoute ou retire des points sélectionnés', (): void => {
  assert.deepEqual(selectMeasurementPoint([], 2), [2])
  assert.deepEqual(selectMeasurementPoint([1], 2), [2])
  assert.deepEqual(selectMeasurementPoint([1], 2, true), [1, 2])
  assert.deepEqual(selectMeasurementPoint([1, 2], 2, true), [1])
})

test('les GeoJSON de mesure séparent tracé, aperçu, sélection et fermeture', (): void => {
  const points: GeographicCoordinate[] = [
    [0, 0],
    [1, 0],
    [1, 1]
  ]

  const open = createMeasurementLineData(points, [2, 1], false, [2, 0])
  assert.deepEqual(
    open.features.map((feature) => feature.properties.role),
    ['path', 'path', 'preview', 'selected']
  )
  assert.deepEqual(open.features[3].geometry.coordinates, [
    [
      [0, 0],
      [1, 1]
    ]
  ])

  const closed = createMeasurementLineData(points, [2, 1], true, [])
  assert.deepEqual(
    closed.features.map((feature) => feature.properties.role),
    ['path', 'path', 'path']
  )
})

test('les GeoJSON de mesure coupent les segments sélectionnés à l’antiméridien', (): void => {
  const data = createMeasurementLineData(
    [
      [179, 0],
      [-179, 0]
    ],
    null,
    false,
    [0, 1]
  )

  assert.deepEqual(
    data.features.map((feature) => feature.properties.role),
    ['path', 'path', 'selected', 'selected']
  )
  assert.deepEqual(data.features[0].geometry.coordinates, [
    [
      [179, 0],
      [180, 0]
    ]
  ])
  assert.deepEqual(data.features[1].geometry.coordinates, [
    [
      [-180, 0],
      [-179, 0]
    ]
  ])
})

test('les points GeoJSON portent leur index, sélection et état d’aimantation', (): void => {
  const data = createMeasurementPointData(
    [
      [4, 5],
      [6, 7]
    ],
    [1],
    true
  )

  assert.deepEqual(
    data.features.map((feature) => feature.properties),
    [
      { pointIndex: 0, label: '1', selected: false, first: true, snapped: true },
      { pointIndex: 1, label: '2', selected: true, first: false, snapped: false }
    ]
  )
})
