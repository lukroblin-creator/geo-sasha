import assert from 'node:assert/strict'
import test from 'node:test'
import { getCountrySummitFacts } from '../src/renderer/src/data/quiz/countrySummitFacts.ts'

test('les sommets de quiz gardent leur nom, leur altitude d’indice et leur clé de réponse', () => {
  const result = getCountrySummitFacts(
    [
      { name: 'Mont Exemple', elevationMeters: 4321 },
      { name: 'Pointe Sans Altitude', elevationMeters: null }
    ],
    'fr-FR'
  )

  assert.deepEqual(result.displayValues, ['Mont Exemple · 4 321 m', 'Pointe Sans Altitude'])
  assert.deepEqual(result.answerValues, ['Mont Exemple', 'Pointe Sans Altitude'])
  assert.deepEqual(result.factKeys, ['mont exemple', 'pointe sans altitude'])
})

test('les quiz de sommets ignorent les noms vides et plafonnent les réponses à huit', () => {
  const result = getCountrySummitFacts(
    [
      { name: '', elevationMeters: 10 },
      ...Array.from({ length: 9 }, (_, index) => ({
        name: `Sommet ${index + 1}`,
        elevationMeters: null
      }))
    ],
    'fr'
  )

  assert.equal(result.answerValues.length, 8)
  assert.equal(result.displayValues.length, 8)
})
