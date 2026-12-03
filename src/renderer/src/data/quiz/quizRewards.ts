import type { QuizHistoryEntry } from './quizHistory'
import type { QuizMode } from './progress'
import { getContinentIdForCountry, quizRegions } from './countryContinents.ts'
import countryCatalog from './countryCatalog.json' with { type: 'json' }
import {
  calculateAntimatterChallengeProgress,
  createEmptyAntimatterChallengeActivity,
  type AntimatterChallengeActivity
} from './antimatterChallenge.ts'

export const quizAchievementTierOrder = [
  'Eau',
  'Granite',
  'Bois',
  'Cuivre',
  'Argent',
  'Or',
  'Platine',
  'Diamant',
  'Glace X',
  'Antimatière'
] as const

export type QuizAchievementTier = (typeof quizAchievementTierOrder)[number]

export const quizAchievementTierColors: Record<QuizAchievementTier, string> = {
  Eau: '#35a9d6',
  Granite: '#90999e',
  Bois: '#806044',
  Cuivre: '#bd783e',
  Argent: '#9eabb0',
  Or: '#d8ac35',
  Platine: '#66e9ff',
  Diamant: '#61cde9',
  'Glace X': '#ff5b32',
  Antimatière: '#f5f7fa'
}

const legacyTierToMaterial = {
  Débutant: 'Eau',
  Amateur: 'Argent',
  Expert: 'Glace X'
} as const

const baseQuizAchievementDefinitions = [
  {
    id: 'first-game',
    titleKey: 'Premier pas',
    descriptionKey: 'Termine une première partie valide.',
    categoryKey: 'Découverte',
    tier: 'Débutant',
    target: 1,
    unit: 'count'
  },
  {
    id: 'ten-games',
    titleKey: 'Rendez-vous régulier',
    descriptionKey: 'Termine dix parties valides.',
    categoryKey: 'Régularité',
    tier: 'Débutant',
    target: 10,
    unit: 'count'
  },
  {
    id: 'first-simple',
    titleKey: 'Prise en main',
    descriptionKey: 'Termine une partie en mode Simple.',
    categoryKey: 'Découverte',
    tier: 'Débutant',
    target: 1,
    unit: 'count'
  },
  {
    id: 'first-flags',
    titleKey: 'Premier regard sur les drapeaux',
    descriptionKey: 'Termine un quiz consacré aux drapeaux.',
    categoryKey: 'Découverte',
    tier: 'Débutant',
    target: 1,
    unit: 'count'
  },
  {
    id: 'first-capitals',
    titleKey: 'Cap sur les capitales',
    descriptionKey: 'Termine un quiz consacré aux capitales.',
    categoryKey: 'Découverte',
    tier: 'Débutant',
    target: 1,
    unit: 'count'
  },
  {
    id: 'first-map-answer',
    titleKey: 'Repères sur la carte',
    descriptionKey: 'Réponds en sélectionnant un territoire sur la carte.',
    categoryKey: 'Découverte',
    tier: 'Débutant',
    target: 1,
    unit: 'count'
  },
  {
    id: 'first-flag-answer',
    titleKey: 'Mémoire des couleurs',
    descriptionKey: 'Réponds à une question en choisissant un drapeau.',
    categoryKey: 'Découverte',
    tier: 'Amateur',
    target: 1,
    unit: 'count'
  },
  {
    id: 'first-capital-answer',
    titleKey: 'Capitale en mémoire',
    descriptionKey: 'Réponds à une question en donnant une capitale.',
    categoryKey: 'Découverte',
    tier: 'Amateur',
    target: 1,
    unit: 'count'
  },
  {
    id: 'three-clue-types',
    titleKey: 'Apprendre à observer',
    descriptionKey: 'Utilise trois types d’indice différents dans tes quiz.',
    categoryKey: 'Méthodes',
    tier: 'Amateur',
    target: 3,
    unit: 'count'
  },
  {
    id: 'three-answer-types',
    titleKey: 'Réponses variées',
    descriptionKey: 'Essaie trois types de réponse différents.',
    categoryKey: 'Méthodes',
    tier: 'Amateur',
    target: 3,
    unit: 'count'
  },
  {
    id: 'try-estimation',
    titleKey: 'Ordres de grandeur',
    descriptionKey: 'Termine une partie en mode Estimation.',
    categoryKey: 'Découverte',
    tier: 'Amateur',
    target: 1,
    unit: 'count'
  },
  {
    id: 'try-draw-borders',
    titleKey: 'Dessiner le monde',
    descriptionKey: 'Termine une partie Dessine les frontières.',
    categoryKey: 'Découverte',
    tier: 'Amateur',
    target: 1,
    unit: 'count'
  },
  {
    id: 'study-country',
    titleKey: 'Curiosité locale',
    descriptionKey: 'Termine un quiz d’étude consacré à un pays.',
    categoryKey: 'Découverte',
    tier: 'Amateur',
    target: 1,
    unit: 'count'
  },
  {
    id: 'versatile-player',
    titleKey: 'Esprit polyvalent',
    descriptionKey: 'Termine des quiz dans trois modes différents.',
    categoryKey: 'Méthodes',
    tier: 'Amateur',
    target: 3,
    unit: 'count'
  },
  {
    id: 'precision',
    titleKey: 'Précision confirmée',
    descriptionKey: 'Atteins au moins 90 % des points sur une partie terminée.',
    categoryKey: 'Maîtrise',
    tier: 'Amateur',
    target: 90,
    unit: 'percent'
  },
  {
    id: 'clean-streak',
    titleKey: 'Série sans aide',
    descriptionKey: 'Réussis cinq réponses de suite du premier coup, sans révéler la solution.',
    categoryKey: 'Régularité',
    tier: 'Amateur',
    target: 5,
    unit: 'count'
  },
  {
    id: 'long-quiz',
    titleKey: 'Endurance géographique',
    descriptionKey: 'Termine un quiz contenant au moins 25 questions.',
    categoryKey: 'Maîtrise',
    tier: 'Amateur',
    target: 25,
    unit: 'questions'
  },
  {
    id: 'map-world',
    titleKey: 'Le monde en mémoire',
    descriptionKey: 'Identifie sur la carte tous les pays du catalogue.',
    categoryKey: 'Maîtrise mondiale',
    tier: 'Expert',
    target: 195,
    unit: 'questions'
  },
  {
    id: 'flags-world',
    titleKey: 'Une planète de drapeaux',
    descriptionKey: 'Retrouve le drapeau de chaque pays du catalogue.',
    categoryKey: 'Maîtrise mondiale',
    tier: 'Expert',
    target: 195,
    unit: 'questions'
  },
  {
    id: 'capitals-world',
    titleKey: 'Atlas des capitales',
    descriptionKey: 'Retrouve la capitale de chaque pays du catalogue.',
    categoryKey: 'Maîtrise mondiale',
    tier: 'Expert',
    target: 195,
    unit: 'questions'
  },
  {
    id: 'personal-best',
    titleKey: 'Nouveau record',
    descriptionKey: 'Améliore ton score sur une configuration déjà jouée.',
    categoryKey: 'Progression',
    tier: 'Débutant',
    target: 1,
    unit: 'count'
  },
  {
    id: 'quick-and-accurate',
    titleKey: 'Rapide et précis',
    descriptionKey:
      'Termine un quiz chronométré avec au moins 85 % des points et en 15 secondes par question en moyenne.',
    categoryKey: 'Contre-la-montre',
    tier: 'Expert',
    target: 1,
    unit: 'count'
  }
] as const

const entityMilestones = [1, 3, 5, 10, 15, 20, 30, 50, 75, 100, 195] as const
const progressiveEntityCategories = [
  { id: 'countries', singular: 'pays', plural: 'pays', maximum: 195 },
  { id: 'flags', singular: 'drapeau', plural: 'drapeaux', maximum: 195 },
  { id: 'capitals', singular: 'capitale', plural: 'capitales', maximum: 195 },
  {
    id: 'map',
    singular: 'pays sur la carte',
    plural: 'pays sur la carte',
    maximum: 195
  },
  {
    id: 'mountains',
    singular: 'chaîne de montagnes',
    plural: 'chaînes de montagnes',
    maximum: 28
  },
  { id: 'summits', singular: 'sommet', plural: 'sommets', maximum: 195 },
  { id: 'rivers', singular: 'fleuve', plural: 'fleuves', maximum: 195 },
  {
    id: 'marine',
    singular: 'mer ou océan',
    plural: 'mers ou océans',
    maximum: 78
  }
] as const

function getEntityMilestoneTier(target: number): QuizAchievementTier {
  if (target === 1) return 'Eau'
  if (target === 3) return 'Granite'
  if (target === 5) return 'Bois'
  if (target === 10) return 'Cuivre'
  if (target === 15) return 'Argent'
  if (target <= 30) return 'Or'
  if (target === 50) return 'Platine'
  if (target <= 100) return 'Diamant'
  return 'Glace X'
}

export const quizAchievementDefinitions = [
  ...baseQuizAchievementDefinitions.map((definition) => ({
    ...definition,
    tier:
      definition.id === 'personal-best' ? ('Bois' as const) : legacyTierToMaterial[definition.tier]
  })),
  ...(
    [
      {
        id: 'map-continent',
        titleKey: 'Un continent sur la carte',
        descriptionKey: 'Identifie tous les pays d’un même continent sur la carte.'
      },
      {
        id: 'flags-continent',
        titleKey: 'Les drapeaux d’un continent',
        descriptionKey: 'Retrouve le drapeau de chaque pays d’un même continent.'
      },
      {
        id: 'capitals-continent',
        titleKey: 'Les capitales d’un continent',
        descriptionKey: 'Retrouve la capitale de chaque pays d’un même continent.'
      }
    ] as const
  ).flatMap((base) =>
    quizRegions
      .filter(({ id }) => id !== 'world')
      .map(({ id: region, label }) => {
        const target = countryCatalog.filter(
          ({ alpha2 }) => getContinentIdForCountry(alpha2) === region
        ).length
        return {
          ...base,
          id: `${base.id}-${region}`,
          scopeLabel: label,
          categoryKey: 'Maîtrise régionale',
          tier: getContinentMasteryTier(target),
          target,
          unit: 'questions' as const
        }
      })
  ),
  {
    id: 'antimatter',
    titleKey: 'Antimatière',
    descriptionKey:
      'Parcours chaque espace, utilise ses commandes et termine les modes de quiz requis pour chaque pays.',
    categoryKey: 'Défi ultime',
    tier: 'Antimatière' as const,
    target: 1,
    unit: 'count' as const
  },
  ...progressiveEntityCategories.flatMap(({ id, singular, plural, maximum }) =>
    entityMilestones
      .filter((target) => target <= maximum)
      .map((target) => ({
        id: `progress-${id}-${target}`,
        titleKey: `${target} ${target === 1 ? singular : plural}`,
        descriptionKey: `Réponds correctement à ${target} ${target === 1 ? singular : plural}.`,
        categoryKey: 'Progression par élément',
        tier: getEntityMilestoneTier(target),
        target,
        unit: 'questions' as const
      }))
  )
]

export type QuizAchievementId = string
export type QuizAchievementUnit = 'count' | 'percent' | 'questions'
export type QuizAchievementProgress = {
  id: QuizAchievementId
  titleKey: string
  descriptionKey: string
  categoryKey: string
  scopeLabel?: string
  tier: QuizAchievementTier
  current: number
  target: number
  unit: QuizAchievementUnit
  unlocked: boolean
  unlockedAt: string | null
}

export function getContinentMasteryTier(countryCount: number): QuizAchievementTier {
  if (countryCount <= 15) return 'Or'
  if (countryCount <= 25) return 'Platine'
  if (countryCount <= 45) return 'Diamant'
  return 'Glace X'
}

type State = { current: number; target?: number; unlocked: boolean; unlockedAt: string | null }
const cleanStreakTarget = 5
const minimumPrecisionPercent = 90
const longQuizQuestionTarget = 25
const minimumTimedQuizPrecision = 0.85
const maximumAverageTimedQuestionMilliseconds = 15_000
const validAnswerKinds = new Set(['countryName', 'capital', 'flag', 'countryOnMap'])

function chronologicalHistory(history: readonly QuizHistoryEntry[]): QuizHistoryEntry[] {
  return history
    .map((entry, index) => ({ entry, index, time: Date.parse(entry.completedAt) }))
    .sort(
      (a, b) =>
        (Number.isFinite(a.time) ? a.time : 0) - (Number.isFinite(b.time) ? b.time : 0) ||
        a.entry.id.localeCompare(b.entry.id) ||
        a.index - b.index
    )
    .map(({ entry }) => entry)
}

function isEligible(entry: QuizHistoryEntry): boolean {
  const questionMode = entry.mode !== 'estimation' && entry.mode !== 'draw-borders'
  return (
    entry.total > 0 &&
    Number.isFinite(entry.score) &&
    Number.isFinite(entry.total) &&
    (!questionMode ||
      entry.simple?.category === 'marine' ||
      entry.questions.length === entry.total) &&
    !entry.timing?.expired &&
    !entry.questions.some(
      (question) => question.status === 'timed-out' || question.status === 'not-reached'
    )
  )
}

function scoreRate(entry: QuizHistoryEntry): number | null {
  return isEligible(entry) ? Math.max(0, Math.min(1, entry.score / entry.total)) : null
}

function setUnlocked(state: State, entry: QuizHistoryEntry): void {
  if (state.unlocked) return
  state.unlocked = true
  state.unlockedAt = Number.isFinite(Date.parse(entry.completedAt)) ? entry.completedAt : null
}

function makeProgress(states: Record<QuizAchievementId, State>): QuizAchievementProgress[] {
  return quizAchievementDefinitions.map((definition) => {
    const state = states[definition.id]
    return {
      ...definition,
      target: state.target ?? definition.target,
      current: Math.min(state.target ?? definition.target, Math.max(0, state.current)),
      unlocked: state.unlocked,
      unlockedAt: state.unlockedAt
    }
  })
}

function isAnswerType(entry: QuizHistoryEntry, kind: string): boolean {
  return (
    (entry.configuration?.answers.includes(kind) ?? false) ||
    entry.mode === kind ||
    entry.simple?.category === kind
  )
}

function isClueType(entry: QuizHistoryEntry, kind: string): boolean {
  return entry.configuration?.clues.includes(kind) ?? false
}

export function calculateQuizAchievements(
  history: readonly QuizHistoryEntry[],
  antimatterActivity: AntimatterChallengeActivity = createEmptyAntimatterChallengeActivity()
): QuizAchievementProgress[] {
  const ordered = chronologicalHistory(history)
  const valid = ordered.filter(isEligible)
  const ids = quizAchievementDefinitions.map(({ id }) => id)
  const states = Object.fromEntries(
    ids.map((id) => [id, { current: 0, unlocked: false, unlockedAt: null }])
  ) as Record<string, State>
  const unlockAtFirstMatch = (
    id: QuizAchievementId,
    entry: QuizHistoryEntry,
    current = 1
  ): void => {
    states[id].current = Math.max(states[id].current, current)
    if (current >= quizAchievementDefinitions.find((item) => item.id === id)!.target)
      setUnlocked(states[id], entry)
  }
  const modes = new Set<QuizMode>()
  const clueKinds = new Set<string>()
  const answerKinds = new Set<string>()
  const progressByAnswer = new Map<string, Set<string>>(
    [...validAnswerKinds].map((kind) => [kind, new Set<string>()])
  )
  const progressByEntity = new Map<string, Set<string>>(
    progressiveEntityCategories.map(({ id }) => [id, new Set<string>()])
  )
  const bestScores = new Map<string, number>()
  let streak = 0
  let longestStreak = 0
  let validGameCount = 0
  let bestPrecision = 0

  for (const entry of ordered) {
    if (!isEligible(entry)) {
      streak = 0
      continue
    }
    validGameCount += 1
    const rate = scoreRate(entry) ?? 0
    modes.add(entry.mode)
    for (const clue of entry.configuration?.clues ?? []) clueKinds.add(clue)
    for (const answer of entry.configuration?.answers ?? []) answerKinds.add(answer)

    unlockAtFirstMatch('first-game', entry, 1)
    unlockAtFirstMatch('ten-games', entry, validGameCount)
    if (entry.simple) unlockAtFirstMatch('first-simple', entry)
    if (entry.mode === 'flags' || isClueType(entry, 'flag'))
      unlockAtFirstMatch('first-flags', entry)
    if (entry.mode === 'capitals') unlockAtFirstMatch('first-capitals', entry)
    if (entry.mode === 'estimation') unlockAtFirstMatch('try-estimation', entry)
    if (entry.mode === 'draw-borders') unlockAtFirstMatch('try-draw-borders', entry)
    if (entry.mode === 'knowledge') unlockAtFirstMatch('study-country', entry)
    if (isAnswerType(entry, 'countryOnMap')) unlockAtFirstMatch('first-map-answer', entry)
    if (isAnswerType(entry, 'flag')) unlockAtFirstMatch('first-flag-answer', entry)
    if (isAnswerType(entry, 'capital')) unlockAtFirstMatch('first-capital-answer', entry)
    states['versatile-player'].current = Math.min(3, modes.size)
    if (modes.size >= 3) setUnlocked(states['versatile-player'], entry)
    states['three-clue-types'].current = Math.min(3, clueKinds.size)
    if (clueKinds.size >= 3) setUnlocked(states['three-clue-types'], entry)
    states['three-answer-types'].current = Math.min(3, answerKinds.size)
    if (answerKinds.size >= 3) setUnlocked(states['three-answer-types'], entry)

    bestPrecision = Math.max(bestPrecision, rate * 100)
    states.precision.current = Math.min(minimumPrecisionPercent, bestPrecision)
    if (rate >= minimumPrecisionPercent / 100) setUnlocked(states.precision, entry)
    if (entry.mode !== 'estimation' && entry.mode !== 'draw-borders') {
      states['long-quiz'].current = Math.max(
        states['long-quiz'].current,
        Math.min(longQuizQuestionTarget, entry.total)
      )
      if (entry.total >= longQuizQuestionTarget) setUnlocked(states['long-quiz'], entry)
    }
    if (entry.comparisonKey) {
      const previous = bestScores.get(entry.comparisonKey)
      if (previous !== undefined && rate > previous && !states['personal-best'].unlocked) {
        states['personal-best'].current = 1
        setUnlocked(states['personal-best'], entry)
      }
      bestScores.set(entry.comparisonKey, Math.max(previous ?? 0, rate))
    }
    if (
      entry.timing &&
      entry.timing.settings.mode !== 'none' &&
      entry.questions.length > 0 &&
      Number.isFinite(entry.timing.elapsedMilliseconds) &&
      entry.timing.elapsedMilliseconds >= 0 &&
      rate >= minimumTimedQuizPrecision &&
      entry.timing.elapsedMilliseconds / entry.questions.length <=
        maximumAverageTimedQuestionMilliseconds
    ) {
      unlockAtFirstMatch('quick-and-accurate', entry)
    }
    if (entry.questions.length === 0) {
      streak = 0
      continue
    }
    for (const question of entry.questions) {
      if (question.status === 'timed-out' || question.status === 'not-reached') {
        streak = 0
        continue
      }
      if (question.correct && !question.revealed && question.attempts === 1) {
        streak += 1
        longestStreak = Math.max(longestStreak, streak)
        if (streak >= cleanStreakTarget) setUnlocked(states['clean-streak'], entry)
      } else streak = 0
      if (question.correct && question.alpha2) {
        for (const kind of progressByAnswer.keys()) {
          if (isAnswerType(entry, kind) || (kind === 'flag' && isClueType(entry, 'flag')))
            progressByAnswer.get(kind)!.add(question.alpha2.toUpperCase())
        }
        const alpha2 = question.alpha2.toUpperCase()
        if (
          isAnswerType(entry, 'countryName') ||
          isAnswerType(entry, 'countryOnMap') ||
          entry.simple?.category === 'country'
        )
          progressByEntity.get('countries')!.add(alpha2)
        if (isAnswerType(entry, 'countryOnMap')) progressByEntity.get('map')!.add(alpha2)
        if (isAnswerType(entry, 'capital')) progressByEntity.get('capitals')!.add(alpha2)
        if (isAnswerType(entry, 'flag') || isClueType(entry, 'flag'))
          progressByEntity.get('flags')!.add(alpha2)
      }
      if (question.correct && question.entityKey && entry.geographicFeatureKind) {
        progressByEntity.get(entry.geographicFeatureKind)!.add(question.entityKey)
      }
    }
    for (const { id, maximum } of progressiveEntityCategories) {
      const current = progressByEntity.get(id)!.size
      for (const target of entityMilestones.filter((milestone) => milestone <= maximum)) {
        const achievementId = `progress-${id}-${target}`
        states[achievementId].current = Math.min(target, current)
        if (current >= target) setUnlocked(states[achievementId], entry)
      }
    }
  }
  states['clean-streak'].current = Math.min(cleanStreakTarget, longestStreak)

  for (const [baseId, kind] of [
    ['map-continent', 'countryOnMap'],
    ['flags-continent', 'flag'],
    ['capitals-continent', 'capital']
  ] as const) {
    for (const { id: region } of quizRegions.filter(({ id }) => id !== 'world')) {
      const countries = countryCatalog.filter(
        ({ alpha2 }) => getContinentIdForCountry(alpha2) === region
      )
      const found = progressByAnswer.get(kind)!
      const achievementId = `${baseId}-${region}`
      const current = countries.filter(({ alpha2 }) => found.has(alpha2)).length
      states[achievementId].current = current
      if (countries.length > 0 && current === countries.length && valid.length)
        setUnlocked(states[achievementId], valid.at(-1)!)
    }
  }
  for (const [id, kind] of [
    ['map-world', 'countryOnMap'],
    ['flags-world', 'flag'],
    ['capitals-world', 'capital']
  ] as const) {
    states[id].current = progressByAnswer.get(kind)!.size
    if (states[id].current >= countryCatalog.length && valid.length)
      setUnlocked(states[id], valid.at(-1)!)
  }
  const antimatter = calculateAntimatterChallengeProgress(history, antimatterActivity)
  states.antimatter.current = antimatter.current
  states.antimatter.target = antimatter.target
  if (antimatter.unlocked) {
    states.antimatter.unlocked = true
    states.antimatter.unlockedAt = antimatterActivity.updatedAt
  }
  return makeProgress(states)
}

export function getNewlyUnlockedQuizAchievements(
  previousHistory: readonly QuizHistoryEntry[],
  nextHistory: readonly QuizHistoryEntry[],
  previousAntimatterActivity: AntimatterChallengeActivity = createEmptyAntimatterChallengeActivity(),
  nextAntimatterActivity: AntimatterChallengeActivity = previousAntimatterActivity
): QuizAchievementProgress[] {
  const previouslyUnlocked = new Set(
    calculateQuizAchievements(previousHistory, previousAntimatterActivity)
      .filter(({ unlocked }) => unlocked)
      .map(({ id }) => id)
  )
  return calculateQuizAchievements(nextHistory, nextAntimatterActivity).filter(
    ({ unlocked, id }) => unlocked && !previouslyUnlocked.has(id)
  )
}
