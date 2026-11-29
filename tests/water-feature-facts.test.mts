import assert from 'node:assert/strict'
import test from 'node:test'

import ihoStatistics from '../src/renderer/src/data/geography/physical/ihoMarineStatistics.json' with { type: 'json' }
import {
  getMarineWaterFacts,
  getRiverWaterFacts
} from '../src/renderer/src/data/geography/physical/waterFeatureFacts.ts'

const testGeometry = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
      [0, 0]
    ]
  ]
}

test('les statistiques IHO locales remplacent la surface géométrique et fournissent le volume', () => {
  const record = ihoStatistics.records.find((candidate) => candidate.name === 'Baltic Sea')
  assert.ok(record)

  const facts = getMarineWaterFacts('mer Baltique', testGeometry)

  assert.equal(facts.surfaceMethod, 'bathymetry')
  assert.equal(facts.surfaceKm2, record.area2dM2 / 1_000_000)
  assert.equal(facts.seabedSurfaceKm2, record.area3dM2 / 1_000_000)
  assert.equal(facts.volumeKm3, record.volumeM3 / 1_000_000_000)
  assert.match(facts.surfaceSource, /IHO results 2010/)
})

test('une appellation marine combinée ne reçoit pas les statistiques d’un seul bassin', () => {
  const facts = getMarineWaterFacts('océan Atlantique', testGeometry)

  assert.equal(facts.surfaceKm2, 85_133_000)
  assert.equal(facts.volumeKm3, 310_410_900)
  assert.equal(facts.surfaceSource, 'NOAA NCEI · calcul ETOPO1')
})

test('une surface issue seulement des contours reste marquée comme estimation cartographique', () => {
  const facts = getMarineWaterFacts('mer inconnue', testGeometry)

  assert.equal(facts.surfaceMethod, 'cartographic-estimate')
  assert.equal(facts.volumeKm3, null)
  assert.equal(
    facts.surfaceSource,
    'Estimation cartographique depuis les contours marins simplifiés'
  )
})

test('les poissons du bassin sont associés aux noms français et aux fleuves déjà documentés', () => {
  const facts = getRiverWaterFacts('Amazone')

  assert.equal(facts.faunaScope, 'Poissons recensés dans le bassin versant')
  assert.equal(facts.faunaBasin, 'Amazon')
  assert.equal(facts.faunaCount, 2815)
  assert.equal(facts.faunaSource, 'Ding et al. · données de poissons d’eau douce par bassin (2024)')
  assert.deepEqual(
    facts.fauna.map((species) => species.fr),
    [
      'Abramites hypselonotus',
      'Acanthicus hystrix',
      'Acanthobunocephalus nicoi',
      'Acanthobunocephalus scruggsi',
      'Acanthodoras cataphractus'
    ]
  )
})

test('les noms anglais et espagnols des cours d’eau sont disponibles au changement de langue', () => {
  const facts = getRiverWaterFacts('Nil', ['Nile', 'Nilo'])

  assert.equal(facts.faunaBasin, 'Nile')
  assert.equal(facts.faunaCount, 194)
  assert.equal(facts.fauna.length, 5)
})
