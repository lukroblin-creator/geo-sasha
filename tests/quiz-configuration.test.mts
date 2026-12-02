import assert from 'node:assert/strict'
import test from 'node:test'

import {
  capitalPresetAnswers,
  capitalPresetClues,
  flagPresetAnswers,
  flagPresetClues,
  getContentLabels,
  getCountryQuizQuestionResult,
  getQuizAnswerWeights,
  getQuizModeForContent,
  idleQuizAnswers,
  idleQuizClues,
  matchesQuizConfiguration,
  matchesSupplementalQuizSettings,
  createRandomQuizSetup
} from '../src/renderer/src/data/quiz/quizConfiguration.ts'

test('les presets drapeaux et capitales sont reconnus sans confondre les configurations mixtes', (): void => {
  assert.equal(getQuizModeForContent(flagPresetClues, flagPresetAnswers), 'flags')
  assert.equal(getQuizModeForContent(capitalPresetClues, capitalPresetAnswers), 'capitals')
  assert.equal(getQuizModeForContent(idleQuizClues, idleQuizAnswers), 'custom')
  assert.equal(
    getQuizModeForContent({ ...flagPresetClues, countryName: true }, flagPresetAnswers),
    'custom'
  )
  assert.equal(
    matchesQuizConfiguration(
      flagPresetClues,
      flagPresetAnswers,
      flagPresetClues,
      flagPresetAnswers
    ),
    true
  )
})

test('les réglages supplémentaires manquants équivalent à false pour comparer deux presets', (): void => {
  assert.equal(matchesSupplementalQuizSettings({}, { currency: false }), true)
  assert.equal(matchesSupplementalQuizSettings({ currency: true }, {}), false)
})

test('les réponses activées se partagent également le point, y compris les réponses complémentaires', (): void => {
  assert.deepEqual(
    getQuizAnswerWeights(
      { countryOnMap: true, flag: false, countryName: true, capital: false },
      { currency: true }
    ),
    { countryOnMap: 1 / 3, countryName: 1 / 3, currency: 1 / 3 }
  )
  assert.deepEqual(getQuizAnswerWeights(idleQuizAnswers), {})
})

test('le résultat de question ne crédite que les réponses justes et leurs points obtenus', (): void => {
  assert.deepEqual(
    getCountryQuizQuestionResult(
      { countryOnMap: 0.5, capital: 0.5 },
      { countryOnMap: true, capital: false },
      { countryOnMap: 0.5, capital: 1 }
    ),
    {
      pointsEarned: 0.25,
      answers: [
        { id: 'countryOnMap', correct: true, pointsEarned: 0.5 },
        { id: 'capital', correct: false, pointsEarned: 0 }
      ]
    }
  )
})

test('les libellés de contenu suivent un ordre stable et passent par la traduction', (): void => {
  assert.equal(
    getContentLabels(
      { flag: true, countryName: false, capital: true, countryOnMap: true },
      (label) => `[${label}]`
    ),
    '[Drapeau], [Capitale], [Territoire sur la carte]'
  )
})

test('une configuration aléatoire garde au moins un indice et une réponse distincts', (): void => {
  const originalRandom = Math.random

  try {
    for (const randomValue of [0, 0.5, 0.99]) {
      Math.random = () => randomValue
      const setup = createRandomQuizSetup()
      const clues = Object.entries(setup.clues)
        .filter(([, enabled]) => enabled)
        .map(([id]) => id)
      const answers = Object.entries(setup.answers)
        .filter(([, enabled]) => enabled)
        .map(([id]) => id)

      assert.ok(clues.length > 0)
      assert.ok(answers.length > 0)
      assert.ok(clues.every((id) => !answers.includes(id)))
      assert.ok(setup.questionCount >= 1)
    }
  } finally {
    Math.random = originalRandom
  }
})
