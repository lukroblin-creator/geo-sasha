import assert from 'node:assert/strict'
import test from 'node:test'

import {
  sortComparatorCountries,
  sortComparatorCountriesByCategoryPriority
} from '../src/renderer/src/data/geography/countryComparatorSorting.ts'
import { getSupplementalLanguageName } from '../src/renderer/src/data/geography/languageNames.ts'

const countries = [
  { name: 'Égypte', value: 118_000_000 },
  { name: 'Soudan', value: 52_000_000 },
  { name: 'France', value: null }
]

test('le tri numérique croissant et décroissant respecte la valeur demandée', (): void => {
  assert.deepEqual(
    sortComparatorCountries(countries, (country) => country.value, 'asc', 'fr-FR').map(
      (country) => country.name
    ),
    ['Soudan', 'Égypte', 'France']
  )
  assert.deepEqual(
    sortComparatorCountries(countries, (country) => country.value, 'desc', 'fr-FR').map(
      (country) => country.name
    ),
    ['Égypte', 'Soudan', 'France']
  )
})

test('les valeurs manquantes restent à la fin et les égalités sont départagées par pays', (): void => {
  const tied = [
    { name: 'Soudan', value: 50 },
    { name: 'Égypte', value: 50 },
    { name: 'France', value: null }
  ]

  assert.deepEqual(
    sortComparatorCountries(tied, (country) => country.value, 'desc', 'fr-FR').map(
      (country) => country.name
    ),
    ['Égypte', 'Soudan', 'France']
  )
})

test('les valeurs textuelles sont triées sans tenir compte de la casse', (): void => {
  const countries = [
    { name: 'Pays B', value: 'Zoulou' },
    { name: 'Pays A', value: 'arabe' }
  ]

  assert.deepEqual(
    sortComparatorCountries(countries, (country) => country.value, 'asc', 'fr-FR').map(
      (country) => country.name
    ),
    ['Pays A', 'Pays B']
  )
})

test('plusieurs catégories sont rangées selon leur priorité puis regroupées par valeurs', (): void => {
  const countries = [
    { name: 'Pays anglophone', languages: ['anglais'] },
    { name: 'Pays francophone', languages: ['français'] },
    { name: 'Pays bilingue', languages: ['anglais', 'français'] },
    { name: 'Pays arabophone', languages: ['arabe'] },
    { name: 'Pays sans donnée', languages: [] }
  ]

  assert.deepEqual(
    sortComparatorCountriesByCategoryPriority(
      countries,
      (country) => country.languages,
      ['français', 'arabe'],
      'fr-FR'
    ).map((country) => country.name),
    ['Pays bilingue', 'Pays francophone', 'Pays arabophone', 'Pays anglophone', 'Pays sans donnée']
  )
})

test('les langues comoriennes utilisent des noms compréhensibles quand Intl ne les reconnaît pas', (): void => {
  assert.equal(getSupplementalLanguageName('wni', 'fr'), 'Comorien ndzwani (anjouanais)')
  assert.equal(getSupplementalLanguageName('zdj', 'fr'), 'Comorien ngazidja (grand comorien)')
  assert.equal(getSupplementalLanguageName('WNI', 'en'), 'Ndzwani Comorian')
  assert.equal(getSupplementalLanguageName('unknown', 'fr'), null)
})
