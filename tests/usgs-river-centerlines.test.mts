import assert from 'node:assert/strict'
import test from 'node:test'

import type { Feature, FeatureCollection, LineString } from 'geojson'

import usgsData from '../src/renderer/src/data/geography/physical/usgsRiverCenterlines.json' with { type: 'json' }
import {
  getUsgsRiverFeature,
  prepareRiverLineData,
  type RiverLineCollection,
  type RiverLineProperties
} from '../src/renderer/src/data/geography/physical/usgsRiverCenterlines.ts'
import { getRiverWaterFacts } from '../src/renderer/src/data/geography/physical/waterFeatureFacts.ts'

test('les 78 tracés USGS sont intacts, sourcés et associés sans ambiguïté aux libellés', () => {
  assert.equal(usgsData.metadata.recordCount, 78)
  assert.equal(usgsData.metadata.matchedMapLabelCount, 68)
  assert.equal(usgsData.metadata.license, 'CC0 1.0 Universal')
  assert.equal(usgsData.features.length, 78)

  for (const feature of usgsData.features) {
    assert.equal(feature.geometry.type, 'MultiLineString')
    assert.ok(feature.geometry.coordinates.length > 0)
    assert.ok(feature.properties.lengthKm > 0)
    assert.ok(feature.properties.sourceName)
  }
})

test('les longueurs USGS complètent les libellés connus sans remplacer les références déjà établies', () => {
  const ganges = getUsgsRiverFeature('Gange')
  assert.ok(ganges)
  const gangesFacts = getRiverWaterFacts('Gange')
  assert.equal(gangesFacts.lengthKm, ganges.properties.lengthKm)
  assert.match(gangesFacts.lengthSource ?? '', /Global High-Resolution River Centerlines/)

  const amazonFacts = getRiverWaterFacts('Amazone')
  assert.equal(amazonFacts.lengthKm, 6_900)
  assert.equal(
    amazonFacts.lengthSource,
    'Agência Nacional de Águas e Saneamento Básico (ANA), Brésil · IBAMA'
  )
  assert.equal(getUsgsRiverFeature('Fleuve Jinsha'), null)
  assert.equal(getRiverWaterFacts('Fleuve inconnu').lengthKm, null)
})

test('les tracés détaillés remplacent leurs doublons uniquement à partir du zoom de détail', () => {
  const line: LineString = {
    type: 'LineString',
    coordinates: [
      [0, 0],
      [1, 1]
    ]
  }
  const feature = (nameEn: string): Feature<LineString, RiverLineProperties> => ({
    type: 'Feature',
    geometry: line,
    properties: { name: nameEn, nameEn, nameEs: nameEn, rank: 1 }
  })
  const baseData: FeatureCollection<LineString, RiverLineProperties> = {
    type: 'FeatureCollection',
    features: [feature('Amazon'), feature('Nile'), feature('Local river')]
  }
  const lowZoom = prepareRiverLineData(
    baseData as unknown as RiverLineCollection,
    false,
    Number.MAX_SAFE_INTEGER
  )
  const highZoom = prepareRiverLineData(
    baseData as unknown as RiverLineCollection,
    true,
    Number.MAX_SAFE_INTEGER
  )

  assert.equal(lowZoom.features.length, 3)
  assert.equal(highZoom.features.length, 79)
  assert.equal(highZoom.features.filter((river) => river.properties.nameEn === 'Amazon').length, 1)
  assert.equal(highZoom.features.filter((river) => river.properties.nameEn === 'Nile').length, 1)
  assert.ok(highZoom.features.some((river) => river.properties.nameEn === 'Local river'))
})
