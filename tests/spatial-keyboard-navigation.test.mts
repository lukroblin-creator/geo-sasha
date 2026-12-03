import assert from 'node:assert/strict'
import test from 'node:test'
import {
  findSpatialFocusIndex,
  isEnterActivatableCheckbox,
  isLateralSpatialDirection
} from '../src/renderer/src/data/spatialKeyboardNavigation.ts'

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

test('spatial navigation favors a control aligned with the requested direction', () => {
  const current = box(100, 300)
  const slightlyAboveAndBeside = box(175, 290)
  const alignedAbove = box(100, 200)

  assert.equal(findSpatialFocusIndex(current, [slightlyAboveAndBeside, alignedAbove], 'up'), 1)
})

test('Enter activates native and ARIA checkboxes, but ignores disabled or unrelated controls', () => {
  assert.equal(isEnterActivatableCheckbox({ tagName: 'INPUT', type: 'checkbox' }), true)
  assert.equal(isEnterActivatableCheckbox({ tagName: 'DIV', role: 'checkbox' }), true)
  assert.equal(
    isEnterActivatableCheckbox({ tagName: 'INPUT', type: 'checkbox', disabled: true }),
    false
  )
  assert.equal(
    isEnterActivatableCheckbox({ tagName: 'DIV', role: 'checkbox', ariaDisabled: 'true' }),
    false
  )
  assert.equal(isEnterActivatableCheckbox({ tagName: 'BUTTON' }), false)
})

test('only lateral arrows exit a dropdown so vertical arrows can keep choosing its options', () => {
  assert.equal(isLateralSpatialDirection('left'), true)
  assert.equal(isLateralSpatialDirection('right'), true)
  assert.equal(isLateralSpatialDirection('up'), false)
  assert.equal(isLateralSpatialDirection('down'), false)
})
