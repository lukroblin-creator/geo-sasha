import assert from 'node:assert/strict'
import test from 'node:test'

import { evaluateGroupedQuizAnswerSubmission } from '../src/renderer/src/data/quiz/groupedQuizAnswers.ts'

const resolveExpected = (value: string): string | undefined =>
  ['alpha', 'beta', 'gamma'].includes(value.toLowerCase()) ? value.toLowerCase() : undefined

test('ignore les réponses groupées vides et les groupes sans valeurs attendues', (): void => {
  assert.deepEqual(evaluateGroupedQuizAnswerSubmission(['alpha'], ['  '], [], resolveExpected), {
    kind: 'ignored'
  })
  assert.deepEqual(evaluateGroupedQuizAnswerSubmission([], ['alpha'], [], resolveExpected), {
    kind: 'ignored'
  })
})

test('une valeur inconnue invalide le groupe et efface les valeurs trouvées', (): void => {
  assert.deepEqual(
    evaluateGroupedQuizAnswerSubmission(
      ['alpha', 'beta'],
      [' Alpha ', 'unknown'],
      ['beta'],
      resolveExpected
    ),
    { kind: 'incorrect', submitted: ['Alpha', 'unknown'], found: [] }
  )
})

test('les groupes incomplets ne comptent que les nouvelles valeurs valides', (): void => {
  assert.deepEqual(
    evaluateGroupedQuizAnswerSubmission(
      ['alpha', 'beta', 'gamma'],
      [' alpha ', 'beta', 'alpha'],
      [],
      resolveExpected
    ),
    {
      kind: 'progress',
      submitted: ['alpha', 'beta', 'alpha'],
      found: ['alpha', 'beta'],
      newlyFoundCount: 2,
      fractionEarned: 2 / 3
    }
  )
})

test('un groupe est correct quand il atteint toutes les valeurs uniques attendues', (): void => {
  assert.deepEqual(
    evaluateGroupedQuizAnswerSubmission(
      ['alpha', 'beta', 'beta'],
      ['beta'],
      ['alpha'],
      resolveExpected
    ),
    {
      kind: 'correct',
      submitted: ['beta'],
      found: ['alpha', 'beta'],
      newlyFoundCount: 1,
      fractionEarned: 0.5
    }
  )
})

test('une valeur déjà trouvée ne rapporte pas de progression supplémentaire', (): void => {
  assert.deepEqual(
    evaluateGroupedQuizAnswerSubmission(['alpha', 'beta'], ['alpha'], ['alpha'], resolveExpected),
    { kind: 'ignored' }
  )
})
