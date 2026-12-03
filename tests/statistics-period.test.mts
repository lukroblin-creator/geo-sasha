import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildCountryQuizStatsFromHistory,
  filterQuizHistoryByPeriod,
  getStatisticsPeriodStart
} from '../src/renderer/src/data/quiz/statisticsPeriod.ts'
import type { QuizHistoryEntry } from '../src/renderer/src/data/quiz/quizHistory.ts'

function entry(completedAt: string, overrides: Partial<QuizHistoryEntry> = {}): QuizHistoryEntry {
  return {
    id: completedAt,
    completedAt,
    mode: 'custom',
    score: 1,
    total: 1,
    presetId: null,
    presetName: null,
    region: 'world',
    settings: [],
    questions: [
      {
        alpha2: 'FR',
        countryName: 'France',
        prompt: 'Capitale',
        answer: 'Paris',
        selectedAnswer: 'Paris',
        correct: true,
        revealed: false,
        attempts: 1,
        points: 0.75,
        answerResults: [{ id: 'capital', correct: true, pointsEarned: 0.75 }]
      }
    ],
    configuration: { region: 'world', gameMode: 'base', clues: [], answers: ['capital'] },
    ...overrides
  }
}

test('les périodes utilisent le jour local, la semaine lundi et le mois en cours', (): void => {
  const now = new Date(2026, 11, 3, 14, 30)
  assert.equal(getStatisticsPeriodStart('today', now).getDate(), 3)
  assert.equal(getStatisticsPeriodStart('week', now).getDate(), 30)
  assert.equal(getStatisticsPeriodStart('week', now).getMonth(), 10)
  assert.equal(getStatisticsPeriodStart('month', now).getDate(), 1)
})

test('le filtre garde uniquement les parties terminées dans la période locale', (): void => {
  const now = new Date(2026, 11, 3, 14, 30)
  const history = [
    entry(new Date(2026, 11, 3, 0, 0).toISOString()),
    entry(new Date(2026, 11, 2, 23, 59).toISOString()),
    entry('date-invalide')
  ]
  assert.equal(filterQuizHistoryByPeriod(history, 'today', now).length, 1)
  assert.equal(filterQuizHistoryByPeriod(history, 'global', now).length, 3)
})

test('les scores par pays et catégorie sont recalculés depuis les réponses datées', (): void => {
  const stats = buildCountryQuizStatsFromHistory([entry('2026-12-03T10:00:00.000Z')])
  assert.equal(stats.FR.answered, 1)
  assert.equal(stats.FR.pointsEarned, 0.75)
  assert.equal(stats.FR.byMode.custom.answered, 1)
  assert.equal(stats.FR.byAnswer.capital.pointsEarned, 0.75)
})
