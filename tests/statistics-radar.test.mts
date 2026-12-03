import assert from 'node:assert/strict'
import test from 'node:test'
import type { CountryQuizStats } from '../src/renderer/src/data/quiz/countryQuizStats.ts'
import {
  calculateStatisticsRadarScores,
  createClosedStatisticsRadarCurve,
  createPartialStatisticsRadarCurveSegments,
  getStatisticsRadarReliabilityColor,
  type StatisticsRadarDimension
} from '../src/renderer/src/data/quiz/statisticsRadar.ts'

function countryStats(byAnswer: CountryQuizStats['byAnswer']): CountryQuizStats {
  const empty = { answered: 0, correct: 0, pointsEarned: 0, pointsPossible: 0 }
  return {
    ...empty,
    byMode: {
      flags: empty,
      capitals: empty,
      custom: empty,
      knowledge: empty,
      estimation: empty,
      'draw-borders': empty
    },
    byAnswer
  }
}

const dimensions: StatisticsRadarDimension[] = [
  { id: 'capital', label: 'Capitale', answerIds: ['capital', 'knowledge:capital'] },
  { id: 'marine', label: 'Mers et océans', answerIds: ['marine'] }
]

test('la toile calcule un score global pondéré sur les points possibles', (): void => {
  const score = calculateStatisticsRadarScores(
    {
      FR: countryStats({
        capital: { answered: 2, correct: 1, pointsEarned: 1.5, pointsPossible: 2 }
      }),
      JP: countryStats({
        'knowledge:capital': { answered: 1, correct: 1, pointsEarned: 1, pointsPossible: 1 }
      })
    },
    dimensions
  )

  assert.deepEqual(score[0], {
    id: 'capital',
    label: 'Capitale',
    answered: 3,
    pointsEarned: 2.5,
    pointsPossible: 3,
    rate: 2.5 / 3
  })
  assert.equal(score[1].rate, null)
  assert.equal(score[1].pointsPossible, 0)
})

test('les catégories sans historique restent sans donnée, pas à zéro', (): void => {
  const [score] = calculateStatisticsRadarScores({ FR: countryStats({}) }, [dimensions[1]])
  assert.equal(score.rate, null)
  assert.equal(score.answered, 0)
})

test('la couleur de la toile mesure le volume de réponses indépendamment du score', (): void => {
  assert.equal(getStatisticsRadarReliabilityColor(0), '#75808c')
  assert.equal(getStatisticsRadarReliabilityColor(1), 'hsl(0 72% 48%)')
  assert.equal(getStatisticsRadarReliabilityColor(50), 'hsl(120 72% 48%)')
  assert.equal(getStatisticsRadarReliabilityColor(500), 'hsl(120 72% 48%)')
  assert.equal(getStatisticsRadarReliabilityColor(Number.NaN), '#75808c')
})

test('la toile construit une courbe fermée et garde une tangente continue entre ses segments', (): void => {
  const points = [
    { x: 190, y: 64 },
    { x: 310, y: 150 },
    { x: 260, y: 290 },
    { x: 110, y: 270 },
    { x: 70, y: 140 }
  ]
  const curve = createClosedStatisticsRadarCurve(points)

  assert.ok(curve)
  assert.equal(curve.segments.length, points.length)
  assert.equal(curve.path.endsWith('Z'), true)
  assert.equal(curve.segments[0]!.start, points[0])
  assert.equal(curve.segments[0]!.end, points[1])

  const incoming = curve.segments[0]!
  const outgoing = curve.segments[1]!
  assert.equal(incoming.end, outgoing.start)
  assert.ok(
    Math.abs(incoming.end.x - incoming.control2.x - (outgoing.control1.x - outgoing.start.x)) <
      1e-10
  )
  assert.ok(
    Math.abs(incoming.end.y - incoming.control2.y - (outgoing.control1.y - outgoing.start.y)) <
      1e-10
  )
})

test('la toile ne dessine pas de contour courbe avec moins de trois points valides', (): void => {
  assert.equal(
    createClosedStatisticsRadarCurve([
      { x: 0, y: 0 },
      { x: 1, y: 1 }
    ]),
    null
  )
  assert.equal(
    createClosedStatisticsRadarCurve([
      { x: 0, y: 0 },
      { x: 1, y: 1 },
      { x: Number.NaN, y: 2 }
    ]),
    null
  )
})

test('les catégories ND ouvrent une rupture sans empêcher les segments mesurés de rester courbes', (): void => {
  const points = [
    { x: 190, y: 64 },
    { x: 310, y: 150 },
    { x: 260, y: 290 },
    null,
    { x: 70, y: 140 }
  ]
  const segments = createPartialStatisticsRadarCurveSegments(points)

  assert.deepEqual(
    segments.map(({ fromIndex, toIndex }) => [fromIndex, toIndex]),
    [
      [0, 1],
      [1, 2],
      [4, 0]
    ]
  )
  assert.equal(
    segments.every(({ path }) => path.includes(' C ')),
    true
  )
})
