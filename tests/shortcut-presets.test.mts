import assert from 'node:assert/strict'
import test from 'node:test'
import { parseShortcutPreset } from '../src/renderer/src/data/shortcutPresets.ts'

const actionIds = ['map.zoomIn', 'quiz.next']

test('un preset conserve les raccourcis du registre et les boutons personnalisés', () => {
  const parsed = parseShortcutPreset(
    {
      version: 1,
      name: 'Mes touches',
      bindings: {
        'map.zoomIn': { key: '+', modifiers: ['Meta'], code: 'Equal' },
        'quiz.next': null
      },
      buttonBindings: [
        {
          signature: 'checkbox|Calques|0',
          label: 'Routes',
          binding: { key: 'r', modifiers: [] }
        }
      ]
    },
    actionIds
  )

  assert.ok(parsed)
  assert.equal(parsed.name, 'Mes touches')
  assert.equal(parsed.bindings['map.zoomIn']?.code, 'Equal')
  assert.equal(parsed.bindings['quiz.next'], null)
  assert.equal(parsed.buttonBindings[0].targetType, 'checkbox')
})

test('un preset invalide ou incompatible est rejeté sans config partielle', () => {
  const base = {
    version: 1,
    name: 'Touches',
    bindings: { 'map.zoomIn': null, 'quiz.next': null },
    buttonBindings: []
  }
  assert.equal(parseShortcutPreset({ ...base, name: ' ' }, actionIds), null)
  assert.equal(parseShortcutPreset({ ...base, bindings: { 'map.zoomIn': null } }, actionIds), null)
  assert.equal(
    parseShortcutPreset(
      {
        ...base,
        buttonBindings: [{ signature: 'x', label: 'X', binding: { key: 'x', modifiers: ['Fn'] } }]
      },
      actionIds
    ),
    null
  )
})
