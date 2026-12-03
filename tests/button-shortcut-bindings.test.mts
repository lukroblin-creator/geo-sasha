import assert from 'node:assert/strict'
import test from 'node:test'
import { isStandaloneShiftBinding } from '../src/renderer/src/data/buttonShortcutBindings.ts'

test('Shift seul est réservé à la loupe pour les boutons et cases', () => {
  assert.equal(isStandaloneShiftBinding({ key: 'Shift', modifiers: [] }), true)
  assert.equal(isStandaloneShiftBinding({ key: 'ArrowDown', modifiers: ['Shift'] }), false)
  assert.equal(isStandaloneShiftBinding({ key: 'Shift', modifiers: ['Control'] }), false)
  assert.equal(isStandaloneShiftBinding(null), false)
})
