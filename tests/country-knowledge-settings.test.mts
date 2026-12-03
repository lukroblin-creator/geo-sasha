import assert from 'node:assert/strict'
import test from 'node:test'
import {
  defaultCountryKnowledgeSettings,
  getCountryKnowledgeChoices,
  getCountryKnowledgeChoiceList,
  normalizeCountryKnowledgeSettings
} from '../src/renderer/src/data/quiz/countryKnowledgeSettings.ts'

test('les réglages du quiz pays sont bornés et conservent leurs valeurs valides', () => {
  assert.deepEqual(
    normalizeCountryKnowledgeSettings({
      answerMode: 'mixed',
      proposalCount: 6,
      showProposalsImmediately: false
    }),
    {
      answerMode: 'mixed',
      proposalCount: 6,
      showProposalsImmediately: false
    }
  )
  assert.deepEqual(
    normalizeCountryKnowledgeSettings({ answerMode: 'unknown', proposalCount: 30 }),
    {
      ...defaultCountryKnowledgeSettings,
      proposalCount: 8
    }
  )
  assert.equal(normalizeCountryKnowledgeSettings({ proposalCount: 1 }).proposalCount, 2)
})

test('les propositions gardent la réponse correcte et respectent le nombre demandé', () => {
  const question = { answer: 'bonne réponse', choices: ['A', 'bonne réponse', 'B', 'C', 'D'] }
  const choices = getCountryKnowledgeChoices(question, 3)
  assert.equal(choices.length, 3)
  assert.ok(choices.includes(question.answer))
  assert.equal(new Set(choices).size, choices.length)
  assert.deepEqual(choices, ['A', question.answer, 'B'])
  assert.notEqual(choices[0], question.answer)
})

test('une réponse absente des choix est ajoutée sans dépasser le nombre configuré', () => {
  const question = { answer: 'bonne réponse', choices: ['A', 'B', 'C'] }
  const choices = getCountryKnowledgeChoices(question, 2)
  assert.equal(choices.length, 2)
  assert.ok(choices.includes(question.answer))
})

test('la génération des choix respecte la quantité demandée tout en conservant la réponse', () => {
  const choices = getCountryKnowledgeChoiceList('bonne réponse', ['A', 'B', 'C', 'D', 'E'], 5)
  assert.equal(choices?.length, 5)
  assert.ok(choices?.includes('bonne réponse'))
})
