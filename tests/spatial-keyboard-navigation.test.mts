import assert from 'node:assert/strict'
import test from 'node:test'
import { findSpatialFocusIndex } from '../src/renderer/src/data/spatialKeyboardNavigation.ts'

const box = (
  left: number,
  top: number,
  width = 40,
  height = 30
): {
  left: number
  right: number
  top: number
  bottom: number
} => ({
  left,
  top,
  right: left + width,
  bottom: top + height
})

test('spatial keyboard navigation chooses the closest visible control in the requested direction', () => {
  const current = box(100, 100)
  const candidates = [box(160, 100), box(100, 160), box(100, 50), box(40, 100)]

  assert.equal(findSpatialFocusIndex(current, candidates, 'right'), 0)
  assert.equal(findSpatialFocusIndex(current, candidates, 'down'), 1)
  assert.equal(findSpatialFocusIndex(current, candidates, 'up'), 2)
  assert.equal(findSpatialFocusIndex(current, candidates, 'left'), 3)
})

test('spatial keyboard navigation ignores controls behind the current focus direction', () => {
  assert.equal(findSpatialFocusIndex(box(100, 100), [box(20, 100)], 'right'), -1)
})
