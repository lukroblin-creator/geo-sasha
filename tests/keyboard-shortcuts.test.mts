import assert from 'node:assert/strict'
import test from 'node:test'
import {
  captureShortcut,
  equivalentShortcuts,
  eventModifiers,
  shortcutMatchesKey,
  type KeyboardShortcutBinding,
  type ShortcutModifier
} from '../src/renderer/src/data/shortcutKeys.ts'

function stroke(
  code: string,
  key: string,
  modifiers: ShortcutModifier[] = []
): Parameters<typeof captureShortcut>[0] {
  return {
    code,
    key,
    altKey: modifiers.includes('Alt'),
    ctrlKey: modifiers.includes('Control'),
    metaKey: modifiers.includes('Meta'),
    shiftKey: modifiers.includes('Shift')
  }
}

test('Option + chiffre reconnaît la rangée numérotée sur les claviers Mac français et US', () => {
  for (const [i, symbol] of ['¡', '™', '£', '¢', '∞'].entries()) {
    const digit = String(i + 1)
    const event = stroke(`Digit${digit}`, symbol, ['Alt'])
    const binding: KeyboardShortcutBinding = { key: digit, modifiers: ['Alt'] }
    assert.ok(shortcutMatchesKey(binding, event.code, event.key, eventModifiers(event), 'é'))
    assert.ok(!shortcutMatchesKey(binding, event.code, event.key, ['Alt', 'Shift']))
    assert.ok(!shortcutMatchesKey(binding, event.code, event.key, []))
    const captured = captureShortcut(event, 'é')
    assert.equal(captured.key, digit)
    assert.ok(equivalentShortcuts(binding, captured))
    assert.ok(shortcutMatchesKey(captured, event.code, 'é', ['Alt'], 'é'))
  }
})

test('Option utilise la lettre du clavier actif et conserve les anciens raccourcis', () => {
  const event = stroke('KeyA', 'œ', ['Alt'])
  const modifiers = eventModifiers(event)
  for (const key of ['q', 'œ']) {
    assert.ok(shortcutMatchesKey({ key, modifiers }, event.code, event.key, modifiers, 'q'))
  }
  assert.ok(!shortcutMatchesKey({ key: 'a', modifiers }, event.code, event.key, modifiers, 'q'))
  const captured = captureShortcut(event, 'q')
  assert.equal(captured.key, 'q')
  assert.equal(captured.code, 'KeyA')
  assert.ok(shortcutMatchesKey(captured, 'KeyA', 'œ', modifiers))
  assert.ok(!shortcutMatchesKey(captured, 'KeyQ', 'œ', modifiers))
})

test('les touches Entrée et les modificateurs seuls respectent la combinaison exacte', () => {
  const altEnter = { key: 'Enter', modifiers: ['Alt'] } satisfies KeyboardShortcutBinding
  assert.ok(shortcutMatchesKey(altEnter, 'Enter', 'Enter', ['Alt']))
  assert.ok(shortcutMatchesKey(altEnter, 'NumpadEnter', 'Enter', ['Alt']))
  assert.ok(!shortcutMatchesKey(altEnter, 'Enter', 'Enter', ['Control']))
  assert.ok(!shortcutMatchesKey(altEnter, 'Enter', 'Enter', ['Meta', 'Alt']))
  const shift = { key: 'Shift', modifiers: [] }
  assert.ok(
    shortcutMatchesKey(
      shift,
      'ShiftLeft',
      'Shift',
      eventModifiers(stroke('ShiftLeft', 'Shift', ['Shift']))
    )
  )
  assert.ok(
    !shortcutMatchesKey(
      shift,
      'ShiftLeft',
      'Shift',
      eventModifiers(stroke('ShiftLeft', 'Shift', ['Alt', 'Shift']))
    )
  )
})

test('Ctrl seul peut parcourir les territoires adjacents sans détourner une combinaison Ctrl', () => {
  const control = { key: 'Control', modifiers: [] } satisfies KeyboardShortcutBinding
  const pressControl = stroke('ControlLeft', 'Control', ['Control'])
  const controlF = stroke('KeyF', 'f', ['Control'])

  assert.ok(
    shortcutMatchesKey(control, pressControl.code, pressControl.key, eventModifiers(pressControl))
  )
  assert.ok(!shortcutMatchesKey(control, controlF.code, controlF.key, eventModifiers(controlF)))
})

test('les raccourcis par défaut de la règle reconnaissent les touches et combinaisons maintenues', () => {
  const bindings: Array<[KeyboardShortcutBinding, ReturnType<typeof stroke>]> = [
    [{ key: 'm', modifiers: [] }, stroke('KeyM', 'm')],
    [{ key: 'Alt', modifiers: [] }, stroke('AltLeft', 'Alt')],
    [{ key: 'Alt', modifiers: ['Control'] }, stroke('AltLeft', 'Alt', ['Control'])],
    [{ key: 'Meta', modifiers: [] }, stroke('MetaLeft', 'Meta')],
    [{ key: 'Backspace', modifiers: [] }, stroke('Backspace', 'Backspace')]
  ]

  for (const [binding, event] of bindings) {
    assert.ok(shortcutMatchesKey(binding, event.code, event.key, eventModifiers(event)))
  }
  assert.ok(!shortcutMatchesKey({ key: 'Alt', modifiers: ['Control'] }, 'AltLeft', 'Alt', ['Alt']))
})
