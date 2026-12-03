import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  buildCapitalQuestions,
  type CapitalCatalogEntry,
  type CapitalRecord
} from '../src/renderer/src/data/quiz/buildCapitalQuestions.ts'
import {
  advanceQuizSession,
  createQuizSession,
  finishQuizSessionByTimeout,
  submitQuizAnswer,
  submitQuizAnswerItems,
  timeoutQuizQuestion
} from '../src/renderer/src/data/quiz/useQuizSession.ts'
import {
  loadQuizHistory,
  saveQuizHistoryEntry,
  summarizeQuizHistoryQuestions
} from '../src/renderer/src/data/quiz/quizHistory.ts'
import { isQuizPreset } from '../src/renderer/src/data/quiz/quizPresetValidation.ts'
import {
  formatDuration,
  getElapsedMilliseconds,
  getQuizConfigurationKey,
  getRemainingMilliseconds,
  isQuizTimingSettings,
  normalizeQuizTiming,
  noQuizTiming
} from '../src/renderer/src/data/quiz/quizTiming.ts'
import { loadQuizProgress, saveCompletedQuiz } from '../src/renderer/src/data/quiz/progress.ts'
import {
  loadCountryQuizStats,
  saveCountryQuizStats,
  updateCountryQuizStats
} from '../src/renderer/src/data/quiz/countryQuizStats.ts'
import { getLabelPrecision } from '../src/renderer/src/data/geography/labelPrecision.ts'
import { normalizeSourceFeatureId } from '../src/renderer/src/data/geography/sourceFeatureIds.ts'
import { geographicGeometryLinks } from '../src/renderer/src/data/geography/geometries.ts'
import {
  getQuizRegionFocusBounds,
  shouldUseQuizBaseRegion,
  quizRegions
} from '../src/renderer/src/data/quiz/countryContinents.ts'

const catalog = JSON.parse(
  await readFile(
    new URL('../src/renderer/src/data/quiz/countryCatalog.json', import.meta.url),
    'utf8'
  )
) as CapitalCatalogEntry[]

const capitals = JSON.parse(
  await readFile(
    new URL('../src/renderer/src/data/quiz/countryCapitals.json', import.meta.url),
    'utf8'
  )
) as CapitalRecord[]

test('chaque continent disponible au quiz possède un cadrage cartographique valide', (): void => {
  for (const { id } of quizRegions.filter(({ id }) => id !== 'world')) {
    const bounds = getQuizRegionFocusBounds(id)
    assert.ok(bounds, `${id} doit avoir un cadrage`)
    assert.ok(bounds[0][0] < bounds[1][0], `${id} doit avoir une largeur positive`)
    assert.ok(bounds[0][1] < bounds[1][1], `${id} doit avoir une hauteur positive`)
  }
})

test('le quiz conserve le cadrage de zone pour les indices cartographiques des pays', (): void => {
  assert.equal(
    shouldUseQuizBaseRegion({
      answerRevealed: false,
      hasMapClue: true,
      targetIsTerritory: false
    }),
    true
  )
  assert.equal(
    shouldUseQuizBaseRegion({
      answerRevealed: false,
      hasMapClue: true,
      targetIsTerritory: true
    }),
    false
  )
  assert.equal(
    shouldUseQuizBaseRegion({
      answerRevealed: true,
      hasMapClue: false,
      targetIsTerritory: false
    }),
    false
  )
})

const explorationCountries = JSON.parse(
  await readFile(
    new URL('../src/renderer/src/data/quiz/countryExplorationData.json', import.meta.url),
    'utf8'
  )
).countries as {
  sourceFeatureId: string | number
  alpha2: string
  capital: string | null
  population: number | null
}[]

function setLocalStorage(initialValues: Record<string, string> = {}): void {
  const values = new Map(Object.entries(initialValues))
  const storage = {
    getItem(key: string): string | null {
      return values.get(key) ?? null
    },
    setItem(key: string, value: string): void {
      values.set(key, value)
    }
  }

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: storage
  })
}

test('le catalogue et les capitales couvrent les mêmes 195 pays', (): void => {
  const countryIds = catalog.map(({ sourceFeatureId }) => sourceFeatureId)
  const countryCodes = catalog.map(({ alpha2 }) => alpha2)
  const capitalIds = capitals.map(({ sourceFeatureId }) => sourceFeatureId)

  assert.equal(catalog.length, 195)
  assert.equal(new Set(countryIds).size, 195)
  assert.equal(new Set(countryCodes).size, 195)
  assert.equal(capitals.length, 195)
  assert.equal(new Set(capitalIds).size, 195)
  assert.deepEqual(new Set(capitalIds), new Set(countryIds))
  assert.ok(catalog.every(({ alpha2 }) => /^[A-Z]{2}$/.test(alpha2)))
  assert.ok(capitals.every(({ capitalName }) => capitalName.trim().length > 0))
})

test('chaque question de capitale propose quatre réponses uniques', (): void => {
  const questions = buildCapitalQuestions(catalog, capitals)

  assert.equal(questions.length, 195)
  for (const question of questions) {
    assert.equal(question.kind, 'capitals')
    assert.equal(question.choices.length, 4, question.countryName)
    assert.equal(new Set(question.choices).size, 4, question.countryName)
    assert.equal(
      question.choices.filter((choice) => choice === question.capitalName).length,
      1,
      question.countryName
    )
  }
})

test('la génération signale une capitale manquante', (): void => {
  assert.throws(() => buildCapitalQuestions(catalog.slice(0, 1), []), /Missing capital for/)
})

test('une session garde la question après erreur et réduit le score selon les essais', (): void => {
  const questions = ['A', 'B', 'C', 'D']
  let session = createQuizSession(questions)

  assert.deepEqual([...session.questionOrder].sort(), questions)
  assert.equal(session.questionIndex, 0)
  assert.equal(session.score, 0)
  assert.equal(session.attemptCount, 0)
  assert.equal(session.completed, false)

  session = submitQuizAnswer(session, false, 'incorrect')
  assert.equal(session.score, 0)
  assert.equal(session.attemptCount, 1)
  assert.equal(session.answerCorrect, false)
  session = submitQuizAnswer(session, true, 'correct')
  assert.equal(session.score, 0.5)
  assert.equal(session.attemptCount, 2)
  assert.equal(session.answerCorrect, true)
  assert.equal(submitQuizAnswer(session, true), session)

  session = advanceQuizSession(session)
  assert.equal(session.questionIndex, 1)
  assert.equal(session.attemptCount, 0)
  assert.equal(session.answerCorrect, null)
  assert.equal(session.selectedAnswer, null)

  session = submitQuizAnswer(session, true)
  assert.equal(session.score, 1.5)
  session = advanceQuizSession(session)
  session = submitQuizAnswer(session, false)
  assert.equal(advanceQuizSession(session), session)
  session = submitQuizAnswer(session, false)
  session = submitQuizAnswer(session, true)
  assert.equal(session.score, 1.75)
  assert.equal(session.attemptCount, 3)
  session = advanceQuizSession(session)

  session = submitQuizAnswer(session, false)
  session = submitQuizAnswer(session, false)
  session = submitQuizAnswer(session, false)
  session = submitQuizAnswer(session, true)
  assert.equal(session.score, 1.75)
  assert.equal(session.attemptCount, 4)
  session = advanceQuizSession(session)
  assert.equal(session.completed, true)
  assert.equal(session.score, 1.75)
  assert.equal(advanceQuizSession(session), session)
})

test('une question combinée répartit son point et garde les essais séparés par réponse', (): void => {
  const weights = { countryOnMap: 1 / 3, flag: 1 / 3, capital: 1 / 3 }
  let session = createQuizSession(['question'], weights)

  session = submitQuizAnswerItems(session, { countryOnMap: true, flag: false })
  assert.equal(session.score, 1 / 3)
  assert.equal(session.answerResults.countryOnMap, true)
  assert.equal(session.answerResults.flag, false)
  assert.equal(session.answerResults.capital, null)

  session = submitQuizAnswerItems(session, { flag: true })
  assert.equal(session.score, 1 / 3 + 0.5 / 3)
  assert.equal(session.answerAttempts.flag, 2)
  assert.equal(session.answerResults.flag, true)

  session = submitQuizAnswerItems(session, { capital: false })
  session = submitQuizAnswerItems(session, { capital: true })
  assert.equal(session.score, 1 / 3 + 0.5 / 3 + 0.5 / 3)
  assert.equal(session.answerAttempts.capital, 2)
  assert.equal(session.answerCorrect, true)
})

test('le résumé d’historique conserve le pays, le résultat et les points', (): void => {
  const [summary] = summarizeQuizHistoryQuestions(
    [
      {
        question: { alpha2: 'CA', frenchCountryName: 'Canada', capitalName: 'Ottawa' },
        correct: true,
        revealed: false,
        selectedAnswer: 'Canada',
        answerAttempts: { countryName: 2 },
        answerPoints: { countryName: 0.5 }
      }
    ],
    'fr'
  )

  assert.deepEqual(summary, {
    alpha2: 'CA',
    countryName: 'Canada',
    prompt: 'Pays à retrouver',
    answer: 'Canada · Ottawa',
    selectedAnswer: 'Canada',
    correct: true,
    revealed: false,
    attempts: 2,
    points: 0.5,
    answerResults: [{ id: 'countryName', correct: true, pointsEarned: 0.5 }],
    status: 'completed'
  })
})

test('le minuteur de question expire sans accepter de réponse après expiration', (): void => {
  const session = createQuizSession(['A', 'B'])
  const expired = timeoutQuizQuestion(session)

  assert.equal(expired.answerTimedOut, true)
  assert.equal(expired.answerRevealed, true)
  assert.equal(submitQuizAnswer(expired, true), expired)
  const advanced = advanceQuizSession(expired)
  assert.equal(advanced.questionHistory[0].timedOut, true)
  assert.equal(advanced.questionIndex, 1)
  assert.equal(advanced.answerTimedOut, false)
})

test('l’expiration globale conserve le score et marque les questions non atteintes', (): void => {
  let session = createQuizSession(['A', 'B', 'C'])
  session = submitQuizAnswer(session, true)
  session = advanceQuizSession(session)
  session = submitQuizAnswer(session, false)
  const expired = finishQuizSessionByTimeout(session)

  assert.equal(expired.completed, true)
  assert.equal(expired.score, 1)
  assert.deepEqual(
    expired.questionHistory.map(({ correct, timedOut, notReached }) => ({
      correct,
      timedOut: timedOut ?? false,
      notReached: notReached ?? false
    })),
    [
      { correct: true, timedOut: false, notReached: false },
      { correct: false, timedOut: true, notReached: false },
      { correct: false, timedOut: false, notReached: true }
    ]
  )
})

test('les réglages et calculs de temps sont validés et déterministes', (): void => {
  assert.equal(
    isQuizTimingSettings({ mode: 'countdown', scope: 'question', limitSeconds: 30 }),
    true
  )
  assert.equal(
    isQuizTimingSettings({ mode: 'countdown', scope: 'question', limitSeconds: 2 }),
    false
  )
  assert.deepEqual(normalizeQuizTiming({ mode: 'unknown' }), noQuizTiming)
  assert.equal(getElapsedMilliseconds(100, 1250), 1150)
  assert.equal(getRemainingMilliseconds(1200, 1250), 0)
  assert.equal(formatDuration(65_000, 'fr'), '1:05')
  assert.equal(
    getQuizConfigurationKey({ b: 2, a: { y: 4, x: 3 } }),
    getQuizConfigurationKey({ a: { x: 3, y: 4 }, b: 2 })
  )
})

test('les historiques plus anciens sans chrono restent lisibles', (): void => {
  setLocalStorage({
    'world-atlas:quiz-history:v1': JSON.stringify([
      {
        id: 'old',
        completedAt: '2026-01-01T00:00:00.000Z',
        mode: 'flags',
        score: 1,
        total: 1,
        presetId: null,
        presetName: null,
        region: 'world',
        settings: [],
        questions: []
      }
    ])
  })
  const [entry] = loadQuizHistory()
  assert.equal(entry?.id, 'old')
  assert.equal(entry?.timing, undefined)
  assert.equal(entry?.configuration, undefined)
})

test('l’historique conserve la configuration complète d’une partie Simple', (): void => {
  setLocalStorage({
    'world-atlas:quiz-history:v1': JSON.stringify([
      {
        id: 'simple-marine-history',
        completedAt: '2026-11-26T00:00:00.000Z',
        mode: 'custom',
        score: 2,
        total: 3,
        presetId: null,
        presetName: null,
        region: 'Europe',
        settings: [],
        questions: [],
        simple: {
          category: 'marine',
          playStyle: 'choices',
          region: 'europe',
          difficulty: 'medium',
          choiceCount: 5,
          showChoicesAtStart: false
        }
      }
    ])
  })

  const [entry] = loadQuizHistory()
  assert.deepEqual(entry?.simple, {
    category: 'marine',
    playStyle: 'choices',
    region: 'europe',
    difficulty: 'medium',
    choiceCount: 5,
    showChoicesAtStart: false
  })
})

test('l’historique conserve les identifiants stables des quiz de relief', (): void => {
  setLocalStorage({
    'world-atlas:quiz-history:v1': JSON.stringify([
      {
        id: 'summit-history',
        completedAt: '2026-11-27T00:00:00.000Z',
        mode: 'custom',
        score: 1,
        total: 1,
        presetId: null,
        presetName: null,
        region: 'world',
        settings: [],
        geographicFeatureKind: 'summits',
        questions: [
          {
            alpha2: null,
            entityKey: 'mountain:everest',
            countryName: 'Everest',
            prompt: 'Sommet',
            answer: 'Everest',
            selectedAnswer: 'Everest',
            correct: true,
            revealed: false,
            attempts: 0,
            points: 1
          }
        ]
      }
    ])
  })

  const [entry] = loadQuizHistory()
  assert.equal(entry?.geographicFeatureKind, 'summits')
  assert.equal(entry?.questions[0]?.entityKey, 'mountain:everest')
})

test('l’historique reste consultable en mémoire si localStorage échoue', (): void => {
  setLocalStorage({
    'world-atlas:quiz-history:v1': JSON.stringify([
      {
        id: 'stored',
        completedAt: '2026-01-01T00:00:00.000Z',
        mode: 'flags',
        score: 1,
        total: 1,
        presetId: null,
        presetName: null,
        region: 'world',
        settings: [],
        questions: []
      }
    ])
  })
  loadQuizHistory()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem(): never {
        throw new Error('storage unavailable')
      },
      setItem(): never {
        throw new Error('storage unavailable')
      }
    }
  })

  const updated = saveQuizHistoryEntry({
    id: 'memory-only',
    completedAt: '2026-01-02T00:00:00.000Z',
    mode: 'flags',
    score: 1,
    total: 1,
    presetId: null,
    presetName: null,
    region: 'world',
    settings: [],
    questions: []
  })

  assert.deepEqual(
    updated.map(({ id }) => id),
    ['memory-only', 'stored']
  )
  assert.deepEqual(loadQuizHistory(), updated)
  setLocalStorage({ 'world-atlas:quiz-history:v1': JSON.stringify(updated) })
})

test('un preset valide conserve le minuteur et son périmètre', (): void => {
  const preset = {
    id: 'preset-capitales',
    name: 'Capitales rapides',
    region: 'europe',
    questionCount: 10,
    clues: { countryOnMap: false, flag: false, countryName: true, capital: false },
    answers: { countryOnMap: false, countryName: false, capital: true, flag: false },
    timing: { mode: 'countdown', scope: 'question', limitSeconds: 25 }
  }
  assert.equal(isQuizPreset(preset, ['world', 'europe'], []), true)
  assert.equal(isQuizPreset({ ...preset, includeTerritories: true }, ['world', 'europe'], []), true)
  assert.equal(
    isQuizPreset({ ...preset, includeTerritories: 'yes' }, ['world', 'europe'], []),
    false
  )
  assert.equal(
    isQuizPreset(
      { ...preset, timing: { ...preset.timing, limitSeconds: 2 } },
      ['world', 'europe'],
      []
    ),
    false
  )
})

test('un historique chronométré garde la configuration de comparaison et son bilan', (): void => {
  const timing = {
    settings: { mode: 'countdown', scope: 'session', limitSeconds: 300 },
    elapsedMilliseconds: 300_000,
    remainingMilliseconds: 0,
    expired: true,
    timedOutQuestions: 1,
    notReachedQuestions: 2
  }
  setLocalStorage({
    'world-atlas:quiz-history:v1': JSON.stringify([
      {
        id: 'timed-out-run',
        completedAt: '2026-11-23T12:00:00.000Z',
        mode: 'capitals',
        score: 4,
        total: 10,
        presetId: 'preset-capitales',
        presetName: 'Capitales rapides',
        region: 'Europe',
        settings: ['10 questions', 'Minuteur : partie entière · 300 s'],
        questions: [],
        comparisonKey: '{"configuration":"capitals-europe"}',
        timing
      }
    ])
  })
  const [entry] = loadQuizHistory()
  assert.equal(entry?.comparisonKey, '{"configuration":"capitals-europe"}')
  assert.deepEqual(entry?.timing, timing)
})

test('la progression sauvegarde les scores séparément par quiz', (): void => {
  setLocalStorage()

  saveCompletedQuiz('flags', 12)
  saveCompletedQuiz('capitals', 8)
  saveCompletedQuiz('flags', 10)
  const progress = loadQuizProgress()

  assert.deepEqual(progress.flags, {
    completedSessions: 2,
    bestScore: 12,
    lastScore: 10
  })
  assert.deepEqual(progress.capitals, {
    completedSessions: 1,
    bestScore: 8,
    lastScore: 8
  })
  assert.deepEqual(loadQuizProgress(), progress)
})

test('les scores décimaux restent lisibles après rechargement', (): void => {
  setLocalStorage()

  saveCompletedQuiz('custom', 1.75)
  assert.deepEqual(loadQuizProgress().custom, {
    completedSessions: 1,
    bestScore: 1.75,
    lastScore: 1.75
  })
})

test('les statistiques par pays suivent les bonnes réponses et le mode de quiz', (): void => {
  setLocalStorage()

  const initial = loadCountryQuizStats()
  const afterCorrect = updateCountryQuizStats(initial, 'fr', 'capitals', true)
  const afterWrong = updateCountryQuizStats(afterCorrect, 'FR', 'flags', false)
  saveCountryQuizStats(afterWrong)

  assert.deepEqual(loadCountryQuizStats().FR, {
    answered: 2,
    correct: 1,
    pointsEarned: 1,
    pointsPossible: 2,
    byMode: {
      flags: { answered: 1, correct: 0, pointsEarned: 0, pointsPossible: 1 },
      capitals: { answered: 1, correct: 1, pointsEarned: 1, pointsPossible: 1 },
      custom: { answered: 0, correct: 0, pointsEarned: 0, pointsPossible: 0 },
      knowledge: { answered: 0, correct: 0, pointsEarned: 0, pointsPossible: 0 },
      estimation: { answered: 0, correct: 0, pointsEarned: 0, pointsPossible: 0 },
      'draw-borders': { answered: 0, correct: 0, pointsEarned: 0, pointsPossible: 0 }
    },
    byAnswer: {}
  })
})

test('les statistiques distinguent les éléments d’une question personnalisée', (): void => {
  setLocalStorage()
  const points = 1 / 3
  const result = {
    pointsEarned: points,
    answers: [
      { id: 'countryOnMap', correct: true, pointsEarned: 1 },
      { id: 'flag', correct: false, pointsEarned: 0 },
      { id: 'capital', correct: false, pointsEarned: 0 }
    ]
  }
  const updated = updateCountryQuizStats(loadCountryQuizStats(), 'FR', 'custom', false, result)
  saveCountryQuizStats(updated)

  const france = loadCountryQuizStats().FR
  assert.ok(france)
  assert.equal(france.correct, 0)
  assert.equal(france.pointsEarned, points)
  assert.equal(france.pointsPossible, 1)
  assert.deepEqual(france.byAnswer.countryOnMap, {
    answered: 1,
    correct: 1,
    pointsEarned: 1,
    pointsPossible: 1
  })
  assert.deepEqual(france.byAnswer.flag, {
    answered: 1,
    correct: 0,
    pointsEarned: 0,
    pointsPossible: 1
  })
  assert.equal(france.byMode.custom.pointsEarned, points)
})

test('les anciennes statistiques restent lisibles sans fabriquer de détails par élément', (): void => {
  setLocalStorage({
    'world-atlas:country-quiz-stats:v1': JSON.stringify({
      FR: {
        answered: 3,
        correct: 2,
        byMode: {
          flags: { answered: 2, correct: 2 },
          capitals: { answered: 1, correct: 0 }
        }
      }
    })
  })

  const france = loadCountryQuizStats().FR
  assert.ok(france)
  assert.equal(france.pointsEarned, 2)
  assert.equal(france.pointsPossible, 3)
  assert.equal(france.byMode.flags.pointsEarned, 2)
  assert.equal(france.byMode.capitals.pointsPossible, 1)
  assert.deepEqual(france.byAnswer, {})
})

test('la progression v2 des drapeaux est reprise sans inventer un score capitales', (): void => {
  setLocalStorage({
    'world-atlas:quiz-progress:v2': JSON.stringify({
      completedCountryFlagSessions: 3,
      bestCountryFlagScore: 17,
      lastCountryFlagScore: 11
    })
  })

  assert.deepEqual(loadQuizProgress(), {
    flags: { completedSessions: 3, bestScore: 17, lastScore: 11 },
    capitals: { completedSessions: 0, bestScore: 0, lastScore: 0 },
    custom: { completedSessions: 0, bestScore: 0, lastScore: 0 },
    knowledge: { completedSessions: 0, bestScore: 0, lastScore: 0 },
    estimation: { completedSessions: 0, bestScore: 0, lastScore: 0 },
    'draw-borders': { completedSessions: 0, bestScore: 0, lastScore: 0 }
  })
})

test('la progression v1 des drapeaux reste lisible', (): void => {
  setLocalStorage({
    'world-atlas:quiz-progress:v1': JSON.stringify({
      completedFlagSessions: 2,
      bestFlagScore: 15,
      lastFlagScore: 9
    })
  })

  assert.deepEqual(loadQuizProgress(), {
    flags: { completedSessions: 2, bestScore: 15, lastScore: 9 },
    capitals: { completedSessions: 0, bestScore: 0, lastScore: 0 },
    custom: { completedSessions: 0, bestScore: 0, lastScore: 0 },
    knowledge: { completedSessions: 0, bestScore: 0, lastScore: 0 },
    estimation: { completedSessions: 0, bestScore: 0, lastScore: 0 },
    'draw-borders': { completedSessions: 0, bestScore: 0, lastScore: 0 }
  })
})

test('la précision des étiquettes augmente avec le zoom', (): void => {
  assert.equal(getLabelPrecision(1.5), 0.05)
  assert.ok(getLabelPrecision(8) < getLabelPrecision(5))
  assert.equal(getLabelPrecision(12), 0.00034332275390625)
  assert.equal(getLabelPrecision(Number.NaN), 0.05)
})

test('les fiches reconnaissent les identifiants géographiques complétés par des zéros', (): void => {
  const countriesBySourceId = new Map(
    explorationCountries.map((country) => [
      normalizeSourceFeatureId(country.sourceFeatureId),
      country
    ])
  )

  for (const [paddedId, alpha2] of [
    ['012', 'DZ'],
    ['076', 'BR']
  ]) {
    const country = countriesBySourceId.get(normalizeSourceFeatureId(paddedId))
    assert.equal(country?.alpha2, alpha2)
    assert.ok(country?.capital)
    assert.ok(country?.population)

    assert.equal(
      normalizeSourceFeatureId(country?.sourceFeatureId),
      normalizeSourceFeatureId(paddedId)
    )
  }
})

test('les polygones ultramarins de France gardent leur entité par résolution', (): void => {
  const territoryAt = (resolution: string, index: number): string | undefined =>
    geographicGeometryLinks.find(
      (link) =>
        link.sourceId === `natural-earth-${resolution}` &&
        link.sourceFeatureId === 250 &&
        link.sourcePolygonIndex === index
    )?.entityId

  assert.equal(territoryAt('110m', 0), 'territory:guyane')
  assert.equal(territoryAt('50m', 0), undefined)
  assert.equal(territoryAt('50m', 9), 'territory:guyane')
  assert.equal(territoryAt('50m', 6), 'territory:guadeloupe')
  assert.equal(territoryAt('10m', 0), 'territory:guyane')
  assert.equal(territoryAt('10m', 6), 'territory:guadeloupe')
  assert.equal(territoryAt('10m', 2), 'territory:martinique')
})
