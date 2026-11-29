import assert from 'node:assert/strict'
import test from 'node:test'

import {
  cameraAxisQuaternion,
  cameraMapOrientation,
  mapOrientationQuaternion,
  multiplyCameraOrientations,
  normalizeCameraAngle,
  normalizeCameraLatitude
} from '../src/renderer/src/components/worldMapCamera.ts'
import { getCameraWheelIntent } from '../src/renderer/src/components/worldMapCameraInteractions.ts'
import { getRestoredCameraViewState } from '../src/renderer/src/components/worldMapCameraView.ts'

const wheelInput = (
  overrides: Partial<Parameters<typeof getCameraWheelIntent>[0]> = {}
): ReturnType<typeof getCameraWheelIntent> =>
  getCameraWheelIntent({
    deltaX: 0,
    deltaY: 10,
    deltaMode: 0,
    containerHeight: 800,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    cameraFreeMode: false,
    cameraPanMode: false,
    ...overrides
  })

test('la molette respecte les unités pixel, ligne et page', (): void => {
  assert.deepEqual(wheelInput({ deltaMode: 1 }), {
    type: 'rotate',
    deltaX: 0,
    deltaY: 160,
    primaryDelta: 160,
    axis: 'orbit',
    useFreeCamera: false
  })
  assert.deepEqual(wheelInput({ deltaMode: 2 }), {
    type: 'rotate',
    deltaX: 0,
    deltaY: 8000,
    primaryDelta: 8000,
    axis: 'orbit',
    useFreeCamera: false
  })
})

test('les gestes de zoom gardent priorité sur la rotation orbitale', (): void => {
  assert.deepEqual(wheelInput({ ctrlKey: true }), { type: 'zoom-at-cursor', zoomOffset: -0.1 })
  assert.deepEqual(wheelInput({ metaKey: true }), { type: 'zoom', zoomOffset: -0.025 })
})

test('les commandes de rotation distinguent les axes, la caméra libre et le déplacement', (): void => {
  assert.deepEqual(wheelInput({ altKey: true, metaKey: true }), {
    type: 'rotate',
    deltaX: 0,
    deltaY: 10,
    primaryDelta: 10,
    axis: 'yaw',
    useFreeCamera: true
  })
  assert.deepEqual(wheelInput({ ctrlKey: true, metaKey: true }), {
    type: 'rotate',
    deltaX: 0,
    deltaY: 10,
    primaryDelta: 10,
    axis: 'pitch',
    useFreeCamera: true
  })
  assert.deepEqual(wheelInput({ shiftKey: true, metaKey: true }).type, 'rotate')
  assert.deepEqual(wheelInput({ cameraPanMode: true }), { type: 'pass-through' })
  assert.equal(wheelInput({ cameraPanMode: true, metaKey: true, altKey: true }).type, 'rotate')
})

test('les angles affichés se replient proprement après plusieurs tours', (): void => {
  assert.equal(normalizeCameraAngle(540), -180)
  assert.equal(normalizeCameraAngle(-540), -180)
  assert.equal(normalizeCameraAngle(725), 5)
})

test('le pitch traverse les pôles sans sortir de la plage de latitude', (): void => {
  assert.equal(normalizeCameraLatitude(91), 89)
  assert.equal(normalizeCameraLatitude(100), 80)
  assert.equal(normalizeCameraLatitude(-100), -80)
  assert.equal(normalizeCameraLatitude(271), -89)
})

test('la restauration de caméra conserve les modes libres uniquement en orbite', (): void => {
  const savedView = {
    sequence: 3,
    longitude: 725,
    latitude: 12,
    zoom: 4,
    bearing: 33,
    pitch: 67,
    roll: -25,
    orbitMode: true,
    freeMode: true
  }

  assert.deepEqual(getRestoredCameraViewState(savedView), {
    orbitMode: true,
    freeMode: true,
    unwrappedYaw: 725,
    unwrappedPitch: 12,
    rotation: { yaw: 5, pitch: 12, roll: -25 },
    freeRotation: { yaw: 33, pitch: 67, roll: -25 }
  })
  assert.equal(getRestoredCameraViewState({ ...savedView, orbitMode: false }).freeMode, false)
})

test('les conversions d’orientation préservent une rotation caméra ordinaire', (): void => {
  const expected = { longitude: 37.5, latitude: 24.25, bearing: -18 }
  const actual = cameraMapOrientation(
    mapOrientationQuaternion(expected.longitude, expected.latitude, expected.bearing)
  )

  assert.ok(Math.abs(actual.longitude - expected.longitude) < 1e-9)
  assert.ok(Math.abs(actual.latitude - expected.latitude) < 1e-9)
  assert.ok(Math.abs(actual.bearing - expected.bearing) < 1e-9)
})

test('les petites rotations composées restent finies en franchissant un pôle', (): void => {
  const current = mapOrientationQuaternion(12, 89, 0)
  const pitch = cameraAxisQuaternion(1, 3)
  const next = cameraMapOrientation(multiplyCameraOrientations(current, pitch))

  assert.ok(Number.isFinite(next.longitude))
  assert.ok(Number.isFinite(next.latitude))
  assert.ok(Number.isFinite(next.bearing))
  assert.ok(next.latitude <= 90 && next.latitude >= -90)
})
