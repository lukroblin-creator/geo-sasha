import assert from 'node:assert/strict'
import test from 'node:test'
import { isPrimaryMapClick } from '../src/renderer/src/data/mapClickGesture.ts'

test('a primary pointer release with no meaningful movement counts as a map click', () => {
  assert.equal(
    isPrimaryMapClick({ pointerId: 7, x: 120, y: 80 }, { pointerId: 7, button: 0, x: 123, y: 82 }),
    true
  )
})

test('map drags, secondary buttons, and mismatched pointer releases are not clicks', () => {
  const start = { pointerId: 7, x: 120, y: 80 }

  assert.equal(isPrimaryMapClick(start, { pointerId: 7, button: 0, x: 125, y: 80 }), false)
  assert.equal(isPrimaryMapClick(start, { pointerId: 7, button: 2, x: 120, y: 80 }), false)
  assert.equal(isPrimaryMapClick(start, { pointerId: 8, button: 0, x: 120, y: 80 }), false)
  assert.equal(isPrimaryMapClick(null, { pointerId: 7, button: 0, x: 120, y: 80 }), false)
})
