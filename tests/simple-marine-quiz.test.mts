import assert from 'node:assert/strict'
import test from 'node:test'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import {
  createSimpleMarineQuizQuestions,
  findSimpleMarineQuizRegion,
  getSimpleMarineRegions,
  marineGeometryContainsPoint
} from '../src/renderer/src/data/quiz/simpleMarineQuiz.ts'
import type { MarineAreaProperties } from '../src/renderer/src/data/geography/marineRegions.ts'

function marineFeature(id: string, geometry: Geometry): Feature<Geometry, MarineAreaProperties> {
  return {
    type: 'Feature',
    geometry,
    properties: { name: id, nameFr: id, nameEs: id, marineId: id, kind: 'sea', minZoom: 0 }
  }
}

test('le mode Simple prépare les océans et mers en français et filtre une zone continentale', (): void => {
  const world = createSimpleMarineQuizQuestions('world', 'expert', 'fr')
  const europe = createSimpleMarineQuizQuestions('europe', 'expert', 'fr')

  assert.ok(world.some((item) => item.name === 'océan Pacifique'))
  assert.ok(world.some((item) => item.name === 'mer Méditerranée'))
  assert.ok(europe.some((item) => item.name === 'mer Méditerranée'))
  assert.ok(europe.length < world.length)
})

test('la difficulté marine limite les plus grandes étendues après le filtre géographique', (): void => {
  const easy = createSimpleMarineQuizQuestions('world', 'easy', 'fr')
  const medium = createSimpleMarineQuizQuestions('world', 'medium', 'fr')
  const expert = createSimpleMarineQuizQuestions('world', 'expert', 'fr')

  assert.equal(easy.length, Math.ceil(expert.length * 0.2))
  assert.equal(medium.length, Math.ceil(expert.length * 0.5))
  assert.ok(easy.every((item) => medium.some((candidate) => candidate.id === item.id)))
  assert.ok(medium.every((item) => expert.some((candidate) => candidate.id === item.id)))
})

test('les zones IHO appariées alimentent la même géométrie hors ligne que la carte et le quiz', (): void => {
  const baltic = getSimpleMarineRegions().features.find(
    (feature) => feature.properties.name === 'Baltic Sea'
  )
  const question = createSimpleMarineQuizQuestions('world', 'expert', 'en').find(
    (item) => item.name === 'Baltic Sea'
  )

  assert.ok(baltic)
  assert.ok(question)
  assert.deepEqual(question.geometry, baltic.geometry)
  assert.equal(baltic.properties.nameFr, 'mer Baltique')
})

test('la sélection maritime respecte les polygones, leurs trous et l’antiméridien', (): void => {
  const polygon: Geometry = {
    type: 'Polygon',
    coordinates: [
      [
        [-10, -10],
        [10, -10],
        [10, 10],
        [-10, 10],
        [-10, -10]
      ],
      [
        [-2, -2],
        [2, -2],
        [2, 2],
        [-2, 2],
        [-2, -2]
      ]
    ]
  }
  const crossingAntimeridian: Geometry = {
    type: 'Polygon',
    coordinates: [
      [
        [170, -10],
        [-170, -10],
        [-170, 10],
        [170, 10],
        [170, -10]
      ]
    ]
  }

  assert.equal(marineGeometryContainsPoint(polygon, 5, 5), true)
  assert.equal(marineGeometryContainsPoint(polygon, 0, 0), false)
  assert.equal(marineGeometryContainsPoint(crossingAntimeridian, 179, 0), true)
  assert.equal(marineGeometryContainsPoint(crossingAntimeridian, 0, 0), false)
})

test('si deux zones marines se chevauchent, le clic sélectionne la plus petite étendue', (): void => {
  const regions: FeatureCollection<Geometry, MarineAreaProperties> = {
    type: 'FeatureCollection',
    features: [
      marineFeature('ocean', {
        type: 'Polygon',
        coordinates: [
          [
            [-20, -20],
            [20, -20],
            [20, 20],
            [-20, 20],
            [-20, -20]
          ]
        ]
      }),
      marineFeature('sea', {
        type: 'Polygon',
        coordinates: [
          [
            [-5, -5],
            [5, -5],
            [5, 5],
            [-5, 5],
            [-5, -5]
          ]
        ]
      })
    ]
  }

  assert.equal(findSimpleMarineQuizRegion(regions, 0, 0), 'sea')
})
