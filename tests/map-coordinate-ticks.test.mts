import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getCoordinateScaleMarks,
  getCoordinateTicks,
  getCoordinateTickStep
} from '../src/renderer/src/components/worldMapCoordinateTicks.ts'

test('coordinate ticks use a readable 1–2–5 scale and refine with zoom', (): void => {
  assert.equal(getCoordinateTickStep(20), 5)
  assert.equal(getCoordinateTickStep(2), 0.5)
  assert.ok(getCoordinateTickStep(2) < getCoordinateTickStep(20))
})

test('coordinate ticks follow the visible range and use enough decimal places', (): void => {
  assert.deepEqual(getCoordinateTicks(-2, 2), [
    { value: -2, precision: 0 },
    { value: -1, precision: 0 },
    { value: 0, precision: 0 },
    { value: 1, precision: 0 },
    { value: 2, precision: 0 }
  ])
  assert.deepEqual(getCoordinateTicks(11.02, 11.08), [
    { value: 11.02, precision: 2 },
    { value: 11.04, precision: 2 },
    { value: 11.06, precision: 2 },
    { value: 11.08, precision: 2 }
  ])
})

test('coordinate tick generation rejects invalid or empty ranges', (): void => {
  assert.deepEqual(getCoordinateTicks(4, 4), [])
  assert.deepEqual(getCoordinateTicks(Number.NaN, 4), [])
})

test('coordinate scales draw short intermediate bars between labeled major divisions', (): void => {
  const marks = getCoordinateScaleMarks(-10, 10)
  const major = marks.filter((mark) => mark.major).map(({ value }) => value)
  const minor = marks.filter((mark) => !mark.major)

  assert.deepEqual(major, [-10, -5, 0, 5, 10])
  assert.equal(minor.length, 16)
  assert.ok(minor.every((mark) => mark.precision === 0))
  assert.deepEqual(getCoordinateScaleMarks(4, 4), [])
})
