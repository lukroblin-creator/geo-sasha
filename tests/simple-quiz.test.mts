import assert from 'node:assert/strict'
import test from 'node:test'

import countryCatalog from '../src/renderer/src/data/quiz/countryCatalog.json' with { type: 'json' }
import {
  createSimpleQuizChoices,
  getSimpleQuizCountryPool
} from '../src/renderer/src/data/quiz/simpleQuiz.ts'
import { getSimpleQuizStatistics } from '../src/renderer/src/data/quiz/simpleQuizStatistics.ts'
import type { QuizHistoryEntry } from '../src/renderer/src/data/quiz/quizHistory.ts'

const alpha2s = countryCatalog.map((country) => country.alpha2)

test('la difficulté simple classe les pays par superficie et applique le pourcentage demandé', (): void => {
  const easy = getSimpleQuizCountryPool(alpha2s, 'world', 'easy')
  const medium = getSimpleQuizCountryPool(alpha2s, 'world', 'medium')
  const expert = getSimpleQuizCountryPool(alpha2s, 'world', 'expert')

  assert.equal(easy.length, Math.ceil(alpha2s.length * 0.2))
  assert.equal(medium.length, Math.ceil(alpha2s.length * 0.5))
  assert.equal(expert.length, alpha2s.length)
  assert.ok(easy.every((alpha2) => medium.includes(alpha2)))
  assert.ok(medium.every((alpha2) => expert.includes(alpha2)))
  assert.equal(easy[0], 'RU')
  assert.equal(easy[1], 'CA')
})

test('la difficulté s’applique après le filtre du continent', (): void => {
  const southAmerica = getSimpleQuizCountryPool(alpha2s, 'south-america', 'easy')

  assert.ok(southAmerica.length > 0)
  assert.ok(
    southAmerica.every((alpha2) =>
      ['AR', 'BO', 'BR', 'CL', 'CO', 'EC', 'GY', 'PE', 'PY', 'SR', 'UY', 'VE'].includes(alpha2)
    )
  )
  assert.equal(southAmerica[0], 'BR')
})

test('les propositions contiennent toujours la bonne réponse sans répétition', (): void => {
  const choices = createSimpleQuizChoices(
    'FR',
    ['FR', 'DE', 'IT', 'ES', 'PT'],
    4,
    new Map([
      ['FR', 'France'],
      ['DE', 'Allemagne'],
      ['IT', 'Italie'],
      ['ES', 'Espagne'],
      ['PT', 'Portugal']
    ]),
    () => 0
  )

  assert.equal(choices.length, 4)
  assert.ok(choices.some((choice) => choice.alpha2 === 'FR' && choice.name === 'France'))
  assert.equal(new Set(choices.map((choice) => choice.alpha2)).size, choices.length)
})

test('le nombre de propositions s’adapte si la zone contient peu de pays', (): void => {
  const choices = createSimpleQuizChoices('FR', ['FR', 'MC'], 6, new Map())

  assert.deepEqual(choices.map((choice) => choice.alpha2).sort(), ['FR', 'MC'])
})

test('les statistiques simples filtrent les parties par leurs quatre réglages', (): void => {
  const history: QuizHistoryEntry[] = [
    {
      id: 'simple-country',
      completedAt: '2026-11-26T10:00:00.000Z',
      mode: 'flags',
      score: 3,
      total: 4,
      presetId: null,
      presetName: null,
      region: 'Europe',
      settings: [],
      questions: [],
      simple: {
        category: 'country',
        playStyle: 'find',
        region: 'europe',
        difficulty: 'easy',
        choiceCount: 4,
        showChoicesAtStart: true
      }
    },
    {
      id: 'simple-marine',
      completedAt: '2026-11-26T11:00:00.000Z',
      mode: 'custom',
      score: 1,
      total: 2,
      presetId: null,
      presetName: null,
      region: 'Monde entier',
      settings: [],
      questions: [],
      simple: {
        category: 'marine',
        playStyle: 'choices',
        region: 'world',
        difficulty: 'expert',
        choiceCount: 6,
        showChoicesAtStart: false
      }
    },
    {
      id: 'curious',
      completedAt: '2026-11-26T12:00:00.000Z',
      mode: 'capitals',
      score: 10,
      total: 10,
      presetId: null,
      presetName: null,
      region: 'Monde entier',
      settings: [],
      questions: []
    }
  ]

  const all = getSimpleQuizStatistics(history, {
    category: 'all',
    playStyle: 'all',
    region: 'all',
    difficulty: 'all'
  })
  assert.equal(all.completedGames, 2)
  assert.equal(all.averageScorePercent, 62.5)
  assert.equal(all.bestScorePercent, 75)
  assert.equal(all.latestScorePercent, 50)
  assert.deepEqual(
    all.entries.map((entry) => entry.id),
    ['simple-marine', 'simple-country']
  )

  const filtered = getSimpleQuizStatistics(history, {
    category: 'marine',
    playStyle: 'choices',
    region: 'world',
    difficulty: 'expert'
  })
  assert.deepEqual(
    filtered.entries.map((entry) => entry.id),
    ['simple-marine']
  )

  const territoryRun = {
    ...history[0]!,
    id: 'simple-country-with-territories',
    simple: { ...history[0]!.simple!, includeTerritories: true }
  }
  const territoryOnly = getSimpleQuizStatistics([...history, territoryRun], {
    category: 'all',
    playStyle: 'all',
    region: 'all',
    difficulty: 'all',
    territoryScope: 'with-territories'
  })
  assert.deepEqual(
    territoryOnly.entries.map(({ id }) => id),
    ['simple-country-with-territories']
  )
})
