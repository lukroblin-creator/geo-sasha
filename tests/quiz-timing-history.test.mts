import assert from 'node:assert/strict'
import test from 'node:test'

import { createQuizTimingHistory, noQuizTiming } from '../src/renderer/src/data/quiz/quizTiming.ts'

test('le chrono consigne une durée écoulée et les résultats des questions', (): void => {
  const history = createQuizTimingHistory(
    { mode: 'stopwatch', scope: 'session', limitSeconds: 60 },
    100,
    1_650,
    2,
    1
  )

  assert.deepEqual(history, {
    settings: { mode: 'stopwatch', scope: 'session', limitSeconds: 60 },
    elapsedMilliseconds: 1_550,
    remainingMilliseconds: null,
    expired: false,
    timedOutQuestions: 2,
    notReachedQuestions: 1
  })
})

test('le minuteur de partie conserve le temps restant et marque son expiration', (): void => {
  const settings = { mode: 'countdown' as const, scope: 'session' as const, limitSeconds: 5 }
  const beforeDeadline = createQuizTimingHistory(settings, 0, 4_999, 0, 0)
  const atDeadline = createQuizTimingHistory(settings, 0, 5_000, 1, 2)

  assert.equal(beforeDeadline?.remainingMilliseconds, 1)
  assert.equal(beforeDeadline?.expired, false)
  assert.equal(atDeadline?.remainingMilliseconds, 0)
  assert.equal(atDeadline?.expired, true)
  assert.equal(atDeadline?.timedOutQuestions, 1)
  assert.equal(atDeadline?.notReachedQuestions, 2)
})

test('le minuteur par question ne fabrique pas un temps restant pour toute la partie', (): void => {
  const history = createQuizTimingHistory(
    { mode: 'countdown', scope: 'question', limitSeconds: 20 },
    1_000,
    8_000,
    1,
    0
  )

  assert.equal(history?.elapsedMilliseconds, 7_000)
  assert.equal(history?.remainingMilliseconds, null)
  assert.equal(history?.expired, false)
})

test('aucun historique temporel n’est créé sans chrono actif ou sans démarrage', (): void => {
  assert.equal(createQuizTimingHistory(noQuizTiming, 0, 2_000, 0, 0), undefined)
  assert.equal(
    createQuizTimingHistory(
      { mode: 'stopwatch', scope: 'session', limitSeconds: 60 },
      null,
      2_000,
      0,
      0
    ),
    undefined
  )
})
