import assert from 'node:assert/strict'
import test from 'node:test'
import { findMapProximityTargetFeature } from '../src/renderer/src/data/quiz/mapProximityTarget.ts'

const sharedSourceFeatures = [
  { properties: { sourceId: 250, entityId: 'country:france' } },
  { properties: { sourceId: 250, entityId: 'territory:guyane' } }
]

test('la proximité résout la géométrie par entité quand la source est partagée', (): void => {
  assert.equal(
    findMapProximityTargetFeature(sharedSourceFeatures, 250, 'territory:guyane'),
    sharedSourceFeatures[1]
  )
  assert.equal(
    findMapProximityTargetFeature(sharedSourceFeatures, 250, 'country:france'),
    sharedSourceFeatures[0]
  )
})

test('la résolution historique par source reste disponible sans entityId', (): void => {
  const features = [{ properties: { sourceId: '00250' } }]
  assert.equal(findMapProximityTargetFeature(features, 250), features[0])
})
