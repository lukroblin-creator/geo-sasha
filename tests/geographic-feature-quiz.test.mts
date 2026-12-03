import assert from 'node:assert/strict'
import test from 'node:test'

import {
  createGeographicFeatureQuestions,
  geographicFeatureTextAnswerMatches,
  getGeographicFeatureChoices
} from '../src/renderer/src/data/quiz/geographicFeatureQuiz.ts'

test('les quiz de relief, sommets, fleuves et étendues marines proposent des questions locales hors ligne', () => {
  for (const kind of ['mountains', 'summits', 'rivers', 'marine'] as const) {
    const questions = createGeographicFeatureQuestions(kind, 'world', 'expert', 'fr')
    assert.ok(questions.length > 10, `${kind} doit avoir un vrai pool de questions`)
    assert.ok(
      questions.every(
        (question) =>
          question.id &&
          question.name.trim() &&
          Number.isFinite(question.longitude) &&
          Number.isFinite(question.latitude)
      )
    )
  }
})

test('la difficulté et la zone géographique réduisent le pool de fleuves de manière déterministe', () => {
  const africaEasy = createGeographicFeatureQuestions('rivers', 'africa', 'easy', 'fr')
  const africaExpert = createGeographicFeatureQuestions('rivers', 'africa', 'expert', 'fr')
  assert.ok(africaEasy.length > 0)
  assert.ok(africaEasy.length < africaExpert.length)
  assert.ok(
    africaEasy.every(
      ({ longitude, latitude }) =>
        longitude >= -18 && longitude <= 52 && latitude >= -35 && latitude <= 38
    )
  )
})

test('les choix contiennent la bonne réponse sans doublon et tolèrent une faute d’orthographe', () => {
  const questions = createGeographicFeatureQuestions('mountains', 'world', 'expert', 'fr')
  const target = questions[0]!
  const choices = getGeographicFeatureChoices(target, questions, 4, () => 0.4)
  assert.equal(choices.length, 4)
  assert.equal(choices.filter(({ id }) => id === target.id).length, 1)
  assert.equal(geographicFeatureTextAnswerMatches('An des', 'Andes'), true)
  assert.equal(geographicFeatureTextAnswerMatches('Alpes', 'Andes'), false)
})
