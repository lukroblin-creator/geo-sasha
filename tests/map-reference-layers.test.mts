import assert from 'node:assert/strict'
import test from 'node:test'

import {
  coordinateGrid,
  coordinateGridDetail,
  coordinateGridFine,
  createVisibleTimeZoneLabels,
  referenceParallels,
  timeZoneBoundaries,
  timeZoneLabels
} from '../src/renderer/src/data/geography/mapReferenceLayers.ts'
import {
  getGlobeLabelVisibilityThreshold,
  getGlobeVisibilityThreshold,
  getCountryFillResolutionOpacity,
  WORLD_BASE_ZOOM
} from '../src/renderer/src/components/mapProjectionUtils.ts'
import {
  isQuizSelectableCountryFeature,
  resolveCountryLocatorFeature,
  type CountryHitFeature
} from '../src/renderer/src/data/geography/countryHitTesting.ts'

test('la grille de coordonnées suit un pas régulier de 15 degrés', () => {
  assert.equal(coordinateGrid.features.length, 35)
  assert.equal(
    coordinateGrid.features.filter(({ properties }) => properties.id.startsWith('longitude-'))
      .length,
    24
  )
  assert.equal(
    coordinateGrid.features.filter(({ properties }) => properties.id.startsWith('latitude-'))
      .length,
    11
  )
  assert.ok(coordinateGrid.features.every(({ geometry }) => geometry.coordinates.length === 73))
})

test('la grille se subdivise à 5 puis 1 degré pour les niveaux de zoom détaillés', () => {
  assert.ok(coordinateGridDetail.features.length > coordinateGrid.features.length)
  assert.ok(coordinateGridFine.features.length > coordinateGridDetail.features.length)
  assert.ok(coordinateGridDetail.features.every(({ properties }) => properties.interval === 5))
  assert.ok(coordinateGridFine.features.every(({ properties }) => properties.interval === 1))
  assert.ok(coordinateGridFine.features.every(({ geometry }) => geometry.coordinates.length > 73))
})

test('les parallèles de référence comprennent équateur, tropiques et cercles polaires', () => {
  assert.deepEqual(
    referenceParallels.features.map(({ properties }) => properties.label),
    [
      'Cercle polaire arctique',
      'Tropique du Cancer',
      'Équateur',
      'Tropique du Capricorne',
      'Cercle polaire antarctique'
    ]
  )
  assert.ok(referenceParallels.features.every(({ geometry }) => geometry.coordinates.length === 73))
  assert.ok(referenceParallels.features.every(({ properties }) => properties.labelEn))
})

test('la vue mondiale de base est légèrement dézoomée', () => {
  assert.equal(WORLD_BASE_ZOOM, 0.87)
})

test('les drapeaux suivent les mêmes fondus de résolution que les territoires', () => {
  assert.equal(getCountryFillResolutionOpacity('110m', 2.22), 1)
  assert.equal(getCountryFillResolutionOpacity('50m', 2.22), 0)
  assert.equal(getCountryFillResolutionOpacity('110m', 3), 0)
  assert.equal(getCountryFillResolutionOpacity('50m', 3), 1)
  assert.equal(getCountryFillResolutionOpacity('50m', 4.5), 1)
  assert.equal(getCountryFillResolutionOpacity('10m', 4.5), 0)
  assert.ok(Math.abs(getCountryFillResolutionOpacity('50m', 4.99) - 0.5) < 1e-10)
  assert.ok(Math.abs(getCountryFillResolutionOpacity('10m', 4.99) - 0.5) < 1e-10)
})

test('les fuseaux horaires et leurs étiquettes sont embarqués hors ligne', () => {
  const zones = new Set(timeZoneBoundaries.features.map(({ properties }) => properties.zone))
  const labels = new Set(timeZoneLabels.features.map(({ properties }) => properties.zone))
  assert.ok(zones.size >= 24)
  assert.deepEqual(labels, zones)
  assert.ok(timeZoneLabels.features.length >= zones.size)
  assert.ok(
    timeZoneBoundaries.features.every(({ properties }) => properties.utcFormat.startsWith('UTC'))
  )
})

test('les étiquettes UTC se replacent dans les fuseaux visibles de la fenêtre', () => {
  const visible = createVisibleTimeZoneLabels([-20, -35, 55, 45])
  const offsets = new Set(visible.features.map(({ properties }) => properties.utcFormat))
  assert.ok(offsets.has('UTC±00:00'))
  assert.ok(offsets.has('UTC+01:00'))
  assert.ok(offsets.has('UTC+02:00'))
  assert.ok(offsets.has('UTC+03:00'))
})

test('le quiz monde ne sélectionne pas les entités territoriales séparées', () => {
  const country: CountryHitFeature = {
    layer: { id: 'countries-fill-10m' },
    geometry: { type: 'Point', coordinates: [0, 0] },
    properties: { sourceId: 438, entityId: 'country:li' }
  }
  const territory: CountryHitFeature = {
    ...country,
    properties: { sourceId: 250, entityId: 'territory:guyane' }
  }
  assert.equal(isQuizSelectableCountryFeature(country), true)
  assert.equal(isQuizSelectableCountryFeature(territory), false)
  assert.equal(
    resolveCountryLocatorFeature({ ...country, layer: { id: 'small-country-locator-hit-area' } }, [
      country
    ]),
    country
  )
})

test('les étiquettes du globe s’arrêtent avant le bord visible de la sphère', () => {
  assert.equal(getGlobeVisibilityThreshold(3.5, 3.5, 2.5), -1)
  assert.equal(getGlobeVisibilityThreshold(2.5, 3.5, 2.5), 0)
  assert.ok(getGlobeLabelVisibilityThreshold(2.5, 3.5, 2.5) >= 0.3)
})
