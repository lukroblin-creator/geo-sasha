import assert from 'node:assert/strict'
import test from 'node:test'
import { getPresetSaveDecision } from '../src/renderer/src/data/quiz/presetSaveDecision.ts'

const presets = [
  { id: 'one', name: 'Capitales du monde' },
  { id: 'two', name: 'Capitales Europe' }
]

test('un nom inédit crée un preset sans remplacer les existants', () => {
  assert.deepEqual(getPresetSaveDecision('Capitales Afrique', presets), { action: 'create' })
})

test('un nom existant demande confirmation sans tenir compte de la casse', () => {
  assert.deepEqual(getPresetSaveDecision(' capitales du MONDE ', presets), {
    action: 'confirm-overwrite',
    preset: presets[0]
  })
})

test('la confirmation explicite autorise le remplacement du preset correspondant', () => {
  assert.deepEqual(getPresetSaveDecision('Capitales Europe', presets, 'two'), {
    action: 'overwrite',
    preset: presets[1]
  })
})

test('un nom vide ne crée ni ne remplace de preset', () => {
  assert.deepEqual(getPresetSaveDecision('   ', presets), { action: 'invalid' })
})
