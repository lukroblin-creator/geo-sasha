import assert from 'node:assert/strict'
import test from 'node:test'
import {
  calculateAntimatterChallengeProgress,
  createEmptyAntimatterChallengeActivity,
  type AntimatterChallengeActivity
} from '../src/renderer/src/data/quiz/antimatterChallenge.ts'
import type {
  QuizHistoryEntry,
  QuizHistoryQuestion
} from '../src/renderer/src/data/quiz/quizHistory.ts'

function question(overrides: Partial<QuizHistoryQuestion> = {}): QuizHistoryQuestion {
  return {
    alpha2: 'FR',
    countryName: 'France',
    prompt: 'Pays à retrouver',
    answer: 'France',
    selectedAnswer: 'France',
    correct: true,
    revealed: false,
    attempts: 1,
    points: 1,
    ...overrides
  }
}

function entry(id: string, overrides: Partial<QuizHistoryEntry> = {}): QuizHistoryEntry {
  return {
    id,
    completedAt: '2026-12-03T00:00:00.000Z',
    mode: 'flags',
    score: 1,
    total: 1,
    presetId: null,
    presetName: null,
    region: 'world',
    settings: [],
    questions: [question()],
    ...overrides
  }
}

test('Antimatière suit les parcours, les contrôles utilisés et les quiz sans fusionner leurs compteurs', (): void => {
  const activity: AntimatterChallengeActivity = {
    ...createEmptyAntimatterChallengeActivity(),
    visitedPaths: ['exploration'],
    discoveredControls: { exploration: ['button|Explorer'] },
    usedControls: { exploration: ['button|Explorer'] }
  }
  const progress = calculateAntimatterChallengeProgress(
    [
      entry('flag-fr'),
      entry('estimate', { mode: 'estimation', questions: [] }),
      entry('expired-capital', {
        mode: 'capitals',
        timing: {
          settings: { mode: 'countdown', scope: 'session', limitSeconds: 30 },
          elapsedMilliseconds: 30_000,
          remainingMilliseconds: 0,
          expired: true,
          timedOutQuestions: 1,
          notReachedQuestions: 0
        }
      })
    ],
    activity
  )

  assert.deepEqual(progress, { current: 4, target: 2746, unlocked: false })
})

test('les modes de quiz différents progressent par pays et une partie incomplète ne compte pas', (): void => {
  const activity = createEmptyAntimatterChallengeActivity()
  const progress = calculateAntimatterChallengeProgress(
    [
      entry('flags-fr'),
      entry('capital-fr', { mode: 'capitals' }),
      entry('knowledge-fr', { mode: 'knowledge' }),
      entry('map-fr', {
        mode: 'custom',
        configuration: {
          region: 'world',
          gameMode: 'base',
          clues: ['countryName'],
          answers: ['countryOnMap']
        }
      }),
      entry('partial-country-name', {
        mode: 'custom',
        configuration: {
          region: 'world',
          gameMode: 'base',
          clues: ['flag'],
          answers: ['countryName']
        },
        questions: []
      })
    ],
    activity
  )

  assert.equal(progress.current, 4)
  assert.equal(progress.unlocked, false)
})
