import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createCountryEntityIdBySourceFeatureId,
  resolveMapEntityId
} from '../src/renderer/src/data/geography/mapEntityIdentity.ts'

const countryEntityIds = createCountryEntityIdBySourceFeatureId([
  { alpha2: 'FR', sourceFeatureId: 250 },
  { alpha2: 'CA', sourceFeatureId: 124 }
])

test('les pays ordinaires reçoivent une identité stable à partir de leur source', (): void => {
  assert.equal(resolveMapEntityId(null, 124, countryEntityIds), 'country:ca')
  assert.equal(resolveMapEntityId(undefined, '0250', countryEntityIds), 'country:france')
})

test('un lien de territoire explicite reste prioritaire sur le pays de la source partagée', (): void => {
  assert.equal(resolveMapEntityId('territory:guyane', 250, countryEntityIds), 'territory:guyane')
})
