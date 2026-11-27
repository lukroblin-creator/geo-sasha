import assert from 'node:assert/strict'
import test from 'node:test'

import { getRiverLabelCoordinate } from '../src/renderer/src/components/worldMapRiverLabels.ts'
import type { Map as MapLibreMap } from 'maplibre-gl'

function createMap(
  projectCoordinate: (coordinate: readonly number[]) => { x: number; y: number }
): MapLibreMap {
  return {
    getCanvas: () => ({ clientWidth: 600, clientHeight: 400 }),
    project: (coordinate: readonly number[]) => projectCoordinate(coordinate)
  } as unknown as MapLibreMap
}

test('une ancre de cours d’eau déjà visible reste inchangée', (): void => {
  const fallback: [number, number] = [10, 20]
  const map = createMap(() => ({ x: 300, y: 200 }))

  assert.equal(getRiverLabelCoordinate(map, 'Nil Bleu', fallback), fallback)
})

test('une ancre hors écran est remplacée par un point visible du cours d’eau', (): void => {
  const fallback: [number, number] = [0, 0]
  const map = createMap((coordinate) =>
    coordinate[0] === 0 && coordinate[1] === 0 ? { x: 900, y: 200 } : { x: 300, y: 200 }
  )

  assert.deepEqual(getRiverLabelCoordinate(map, 'BLUE NILE', fallback), [37.17896, 11.03576])
})

test('une ancre hors écran garde le point de repli si le nom est inconnu', (): void => {
  const fallback: [number, number] = [0, 0]
  const map = createMap(() => ({ x: 900, y: 200 }))

  assert.equal(getRiverLabelCoordinate(map, 'rivière inconnue', fallback), fallback)
})
