import assert from 'node:assert/strict'
import test from 'node:test'

import { getBundledSourceCitations, sourceCatalog } from '../src/renderer/src/data/sourceCatalog.ts'

test('le catalogue regroupe des sources citées avec des identifiants, usages et URL uniques', () => {
  assert.ok(sourceCatalog.length >= 20)
  assert.equal(new Set(sourceCatalog.map(({ id }) => id)).size, sourceCatalog.length)
  assert.equal(new Set(sourceCatalog.map(({ url }) => url)).size, sourceCatalog.length)
  for (const source of sourceCatalog) {
    assert.ok(source.id)
    assert.ok(source.name)
    assert.ok(source.usage)
    assert.match(source.url, /^https:\/\//)
  }
})

test('les citations spécifiques aux pays, territoires et autres catalogues sont chargées hors ligne', () => {
  const citations = getBundledSourceCitations()
  assert.ok(citations.length >= 40)
  assert.ok(citations.some(({ name }) => name.includes('Fiche pays AL')))
  assert.ok(citations.some(({ name }) => name.includes('Mafinga')))
  assert.ok(citations.every(({ url }) => url.startsWith('https://')))
})
