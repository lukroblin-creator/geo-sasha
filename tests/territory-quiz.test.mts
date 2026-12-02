import assert from 'node:assert/strict'
import test from 'node:test'
import type { Geometry } from 'geojson'
import {
  getTerritoryQuizRegion,
  getTerritoryQuizRegionFromGeometry,
  combineMapQuizQuestionPools,
  createTerritoryMapQuizQuestions,
  quizQuestionAcceptsMapEntity,
  quizTargetMatchesEntity,
  territoryIsCompatibleWithMapQuiz
} from '../src/renderer/src/data/quiz/territoryQuiz.ts'

const franceTerritory = {
  id: 'territory:clipperton',
  name: 'Clipperton',
  alpha2: null,
  sovereignAlpha2: 'FR',
  sourceFeatureId: 250
}

test('la case désactivée garde les pays seuls et la case activée ajoute les territoires compatibles', (): void => {
  const countryQuestions = [{ entityId: 'country:france' }]
  const territoryQuestions = [{ entityId: 'territory:guyane' }]
  assert.deepEqual(combineMapQuizQuestionPools(countryQuestions, territoryQuestions, false), [
    countryQuestions[0]
  ])
  assert.deepEqual(combineMapQuizQuestionPools(countryQuestions, territoryQuestions, true), [
    ...countryQuestions,
    ...territoryQuestions
  ])
})

test('les territoires sont classés selon leur emplacement géographique', (): void => {
  assert.equal(getTerritoryQuizRegion(-52, 5), 'south-america')
  assert.equal(getTerritoryQuizRegion(-61, 16), 'north-america')
  assert.equal(getTerritoryQuizRegion(55, -21), 'africa')
  assert.equal(getTerritoryQuizRegion(166, -22), 'oceania')
  assert.equal(getTerritoryQuizRegion(0, 0), 'africa')
})

test('les territoires du Pacifique éloignés des enveloppes continentales sont classés en Océanie', (): void => {
  const pacificGeometry: Geometry = {
    type: 'Polygon',
    coordinates: [
      [
        [-130, -25],
        [-129, -25],
        [-129, -24],
        [-130, -24],
        [-130, -25]
      ]
    ]
  }
  assert.equal(getTerritoryQuizRegionFromGeometry(pacificGeometry, 'territory:pn'), 'oceania')
})

test('un territoire sans code ISO ou capitale reste jouable au nom et sur la carte', (): void => {
  assert.equal(
    territoryIsCompatibleWithMapQuiz(
      {
        region: 'world',
        countryNameClue: true,
        capitalClue: false,
        flagClue: false,
        onlyMapAnswer: true,
        hasSupplementalContent: false
      },
      franceTerritory,
      'north-america'
    ),
    true
  )
  assert.equal(
    territoryIsCompatibleWithMapQuiz(
      {
        region: 'world',
        countryNameClue: false,
        capitalClue: true,
        flagClue: false,
        onlyMapAnswer: true,
        hasSupplementalContent: false
      },
      franceTerritory,
      'north-america'
    ),
    false
  )
})

test('les territoires incompatibles avec le format choisi restent hors du pool', (): void => {
  const options = {
    region: 'world' as const,
    countryNameClue: true,
    capitalClue: false,
    flagClue: false,
    onlyMapAnswer: true,
    hasSupplementalContent: false
  }
  assert.equal(
    territoryIsCompatibleWithMapQuiz({ ...options, onlyMapAnswer: false }, franceTerritory, null),
    false
  )
  assert.equal(
    territoryIsCompatibleWithMapQuiz(
      { ...options, hasSupplementalContent: true },
      franceTerritory,
      null
    ),
    false
  )
  assert.equal(
    territoryIsCompatibleWithMapQuiz(
      { ...options, region: 'europe' },
      franceTerritory,
      'north-america'
    ),
    false
  )
})

test('des identifiants source partagés ne rendent pas un territoire et son pays équivalents', (): void => {
  const territory = { sourceFeatureId: 250, entityId: 'territory:guyane' }
  const sovereign = { sourceFeatureId: 250, entityId: 'country:france' }
  assert.equal(quizTargetMatchesEntity(territory, sovereign), false)
  assert.equal(quizTargetMatchesEntity(territory, territory), true)
  assert.equal(quizQuestionAcceptsMapEntity(territory, sovereign), false)
  assert.equal(quizQuestionAcceptsMapEntity(territory, territory), true)
  assert.equal(quizTargetMatchesEntity({ sourceFeatureId: 4 }, { sourceFeatureId: 4 }), true)
})

test('une question groupée accepte exactement ses entités membres', (): void => {
  const groupedQuestion = {
    sourceFeatureId: 250,
    entityId: 'country:france',
    countryAnswerGroup: [
      { sourceFeatureId: 250, entityId: 'country:france' },
      { sourceFeatureId: 250, entityId: 'territory:guyane' }
    ]
  }
  assert.equal(
    quizQuestionAcceptsMapEntity(groupedQuestion, {
      sourceFeatureId: 250,
      entityId: 'territory:guyane'
    }),
    true
  )
  assert.equal(
    quizQuestionAcceptsMapEntity(groupedQuestion, {
      sourceFeatureId: 250,
      entityId: 'territory:martinique'
    }),
    false
  )
})

test('le pool territorial utilise la géométrie locale et garde les cibles partageant une source séparées', (): void => {
  const questions = createTerritoryMapQuizQuestions(
    'fr',
    {
      region: 'world',
      countryNameClue: true,
      capitalClue: false,
      flagClue: false,
      onlyMapAnswer: true,
      hasSupplementalContent: false
    },
    [
      {
        type: 'Feature',
        properties: { entityId: 'territory:guyane' },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [-53, 4],
              [-51, 4],
              [-51, 6],
              [-53, 6],
              [-53, 4]
            ]
          ]
        }
      }
    ]
  )
  const guyane = questions.find((question) => question.entityId === 'territory:guyane')
  assert.ok(guyane)
  assert.equal(guyane.sourceFeatureId, 250)
  assert.equal(guyane.countryAnswerGroup[0]?.entityId, 'territory:guyane')
  assert.equal(guyane.quizRegion, 'south-america')
  assert.equal(getTerritoryQuizRegion(-52, 5), 'south-america')
})
