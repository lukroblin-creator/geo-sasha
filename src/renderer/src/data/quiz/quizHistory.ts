import type { QuizMode } from './progress'
import { isQuizTimingSettings, type QuizTimingSettings } from './quizTiming.ts'
import type { SimpleQuizCategory, SimpleQuizDifficulty, SimpleQuizPlayStyle } from './simpleQuiz.ts'
import type { QuizRegion } from './countryContinents.ts'
import type { QuizGameMode } from './quizConfiguration.ts'

export type QuizHistoryConfiguration = {
  region: QuizRegion
  gameMode: QuizGameMode
  clues: string[]
  answers: string[]
  /** Missing on older history entries; interpreted as countries only. */
  includeTerritories?: boolean
}

export type QuizHistoryQuestionStatus = 'completed' | 'timed-out' | 'not-reached'

export type QuizHistoryTiming = {
  settings: QuizTimingSettings
  elapsedMilliseconds: number
  remainingMilliseconds: number | null
  expired: boolean
  timedOutQuestions: number
  notReachedQuestions: number
}

export type QuizHistorySimpleSettings = {
  category: SimpleQuizCategory
  playStyle: SimpleQuizPlayStyle
  region: QuizRegion
  difficulty: SimpleQuizDifficulty
  choiceCount: number
  showChoicesAtStart: boolean
  /** Missing on older entries; interpreted as countries only. */
  includeTerritories?: boolean
}

export type QuizHistoryQuestion = {
  alpha2: string | null
  /** Stable catalog ID for a non-country feature question. */
  entityKey?: string
  countryName: string
  prompt: string
  answer: string
  selectedAnswer: string
  correct: boolean
  revealed: boolean
  attempts: number
  points: number
  /** Per-answer outcomes preserve category scores when statistics are filtered by date. */
  answerResults?: { id: string; correct: boolean; pointsEarned: number }[]
  status?: QuizHistoryQuestionStatus
}

export type QuizHistoryEntry = {
  id: string
  completedAt: string
  mode: QuizMode
  score: number
  total: number
  presetId: string | null
  presetName: string | null
  region: string
  settings: string[]
  questions: QuizHistoryQuestion[]
  comparisonKey?: string
  timing?: QuizHistoryTiming
  /** Aggregate click accuracy samples recorded while map borders were hidden. */
  borderlessMapPrecision?: { total: number; samples: number }
  simple?: QuizHistorySimpleSettings
  /** Stable, locale-independent quiz content metadata for achievement progress. */
  configuration?: QuizHistoryConfiguration
  geographicFeatureKind?: 'mountains' | 'summits' | 'rivers' | 'marine'
}

export type QuizHistorySourceRow = {
  question: unknown
  correct: boolean
  revealed: boolean
  selectedAnswer: string | null
  answerResults?: Record<string, boolean | null>
  answerAttempts: Record<string, number>
  answerPoints: Record<string, number>
  timedOut?: boolean
  notReached?: boolean
}

export function summarizeQuizHistoryQuestions(
  rows: readonly QuizHistorySourceRow[],
  language: string
): QuizHistoryQuestion[] {
  const localizedNames = new Intl.DisplayNames([language], { type: 'region' })
  return rows.map((row) => {
    const question = row.question as {
      alpha2?: string
      isTerritory?: boolean
      countryName?: string
      frenchCountryName?: string
      prompt?: string
      answer?: string
      capitalName?: string
      kind?: string
      countryAnswerGroup?: { alpha2: string; name: string }[]
    }
    const alpha2 = question.isTerritory ? null : (question.alpha2?.toUpperCase() ?? null)
    const countryName = alpha2
      ? (localizedNames.of(alpha2) ?? question.frenchCountryName ?? question.countryName ?? alpha2)
      : (question.frenchCountryName ?? question.countryName ?? '')
    return {
      alpha2,
      countryName,
      prompt: question.prompt ?? 'Pays à retrouver',
      answer:
        question.answer ??
        ((question.countryAnswerGroup?.length ?? 0) > 1
          ? question.countryAnswerGroup?.map(({ name }) => name).join(', ')
          : [question.frenchCountryName ?? question.countryName, question.capitalName]
              .filter(Boolean)
              .join(' · ')) ??
        '',
      selectedAnswer: row.selectedAnswer ?? '',
      correct: row.correct,
      revealed: row.revealed,
      attempts: Math.max(0, ...Object.values(row.answerAttempts)),
      points: Object.values(row.answerPoints).reduce((sum, points) => sum + points, 0),
      answerResults: Object.keys({ ...row.answerAttempts, ...row.answerPoints }).map((id) => ({
        id: getHistoryAnswerStatId(id, question.kind),
        correct: row.answerResults?.[id] ?? (row.answerPoints[id] ?? 0) > 0,
        pointsEarned: Math.max(0, Math.min(1, row.answerPoints[id] ?? 0))
      })),
      status: row.notReached ? 'not-reached' : row.timedOut ? 'timed-out' : 'completed'
    }
  })
}

function getHistoryAnswerStatId(id: string, kind: unknown): string {
  if (typeof kind === 'string' && id === 'answer') return `knowledge:${kind}`
  const supplementalIds: Record<string, string> = {
    officialLanguage: 'knowledge:language',
    currency: 'knowledge:currency',
    webDomain: 'knowledge:web-domain',
    highestPoint: 'knowledge:summits',
    summits: 'knowledge:summits',
    majorCities: 'knowledge:city',
    majorRivers: 'knowledge:majorRivers'
  }
  return supplementalIds[id] ?? id
}

const STORAGE_KEY = 'world-atlas:quiz-history:v1'
const HISTORY_LIMIT = 500
let inMemoryQuizHistory: QuizHistoryEntry[] = []
const quizModes: QuizMode[] = [
  'flags',
  'capitals',
  'custom',
  'knowledge',
  'estimation',
  'draw-borders'
]

function isHistoryQuestion(value: unknown): value is QuizHistoryQuestion {
  if (!value || typeof value !== 'object') return false
  const question = value as Record<string, unknown>
  return (
    (question.alpha2 === null || typeof question.alpha2 === 'string') &&
    typeof question.countryName === 'string' &&
    typeof question.prompt === 'string' &&
    typeof question.answer === 'string' &&
    typeof question.selectedAnswer === 'string' &&
    typeof question.correct === 'boolean' &&
    typeof question.revealed === 'boolean' &&
    typeof question.attempts === 'number' &&
    typeof question.points === 'number' &&
    (question.answerResults === undefined ||
      (Array.isArray(question.answerResults) &&
        question.answerResults.every(
          (answer) =>
            Boolean(answer) &&
            typeof answer.id === 'string' &&
            typeof answer.correct === 'boolean' &&
            typeof answer.pointsEarned === 'number' &&
            Number.isFinite(answer.pointsEarned)
        ))) &&
    (question.entityKey === undefined || typeof question.entityKey === 'string') &&
    (question.status === undefined ||
      ['completed', 'timed-out', 'not-reached'].includes(String(question.status)))
  )
}

function isHistoryEntry(value: unknown): value is QuizHistoryEntry {
  if (!value || typeof value !== 'object') return false
  const entry = value as Record<string, unknown>
  return (
    typeof entry.id === 'string' &&
    typeof entry.completedAt === 'string' &&
    typeof entry.mode === 'string' &&
    quizModes.includes(entry.mode as QuizMode) &&
    typeof entry.score === 'number' &&
    Number.isFinite(entry.score) &&
    typeof entry.total === 'number' &&
    Number.isFinite(entry.total) &&
    (entry.presetId === null || typeof entry.presetId === 'string') &&
    (entry.presetName === null || typeof entry.presetName === 'string') &&
    typeof entry.region === 'string' &&
    Array.isArray(entry.settings) &&
    entry.settings.every((setting) => typeof setting === 'string') &&
    Array.isArray(entry.questions) &&
    entry.questions.every(isHistoryQuestion) &&
    (entry.comparisonKey === undefined || typeof entry.comparisonKey === 'string') &&
    (entry.borderlessMapPrecision === undefined ||
      isBorderlessMapPrecision(entry.borderlessMapPrecision)) &&
    (entry.timing === undefined || isHistoryTiming(entry.timing)) &&
    (entry.simple === undefined || isSimpleQuizHistorySettings(entry.simple)) &&
    (entry.configuration === undefined || isHistoryConfiguration(entry.configuration)) &&
    (entry.geographicFeatureKind === undefined ||
      ['mountains', 'summits', 'rivers', 'marine'].includes(String(entry.geographicFeatureKind)))
  )
}

function isHistoryConfiguration(value: unknown): value is QuizHistoryConfiguration {
  if (!value || typeof value !== 'object') return false
  const configuration = value as Record<string, unknown>
  return (
    ['world', 'africa', 'north-america', 'south-america', 'asia', 'europe', 'oceania'].includes(
      String(configuration.region)
    ) &&
    ['base', 'estimation', 'draw-borders'].includes(String(configuration.gameMode)) &&
    Array.isArray(configuration.clues) &&
    configuration.clues.every((item) => typeof item === 'string') &&
    Array.isArray(configuration.answers) &&
    configuration.answers.every((item) => typeof item === 'string') &&
    (configuration.includeTerritories === undefined ||
      typeof configuration.includeTerritories === 'boolean')
  )
}

function isSimpleQuizHistorySettings(value: unknown): value is QuizHistorySimpleSettings {
  if (!value || typeof value !== 'object') return false
  const settings = value as Record<string, unknown>
  return (
    ['country', 'capital', 'flag', 'marine'].includes(String(settings.category)) &&
    ['find', 'eliminate', 'choices'].includes(String(settings.playStyle)) &&
    ['world', 'africa', 'north-america', 'south-america', 'asia', 'europe', 'oceania'].includes(
      String(settings.region)
    ) &&
    ['easy', 'medium', 'expert'].includes(String(settings.difficulty)) &&
    typeof settings.choiceCount === 'number' &&
    Number.isInteger(settings.choiceCount) &&
    settings.choiceCount >= 2 &&
    typeof settings.showChoicesAtStart === 'boolean' &&
    (settings.includeTerritories === undefined || typeof settings.includeTerritories === 'boolean')
  )
}

function isHistoryTiming(value: unknown): value is QuizHistoryTiming {
  if (!value || typeof value !== 'object') return false
  const timing = value as Record<string, unknown>
  return Boolean(
    isQuizTimingSettings(timing.settings) &&
    typeof timing.elapsedMilliseconds === 'number' &&
    Number.isFinite(timing.elapsedMilliseconds) &&
    (timing.expired === undefined || typeof timing.expired === 'boolean') &&
    (timing.remainingMilliseconds === null ||
      (typeof timing.remainingMilliseconds === 'number' &&
        Number.isFinite(timing.remainingMilliseconds))) &&
    typeof timing.timedOutQuestions === 'number' &&
    Number.isInteger(timing.timedOutQuestions) &&
    typeof timing.notReachedQuestions === 'number' &&
    Number.isInteger(timing.notReachedQuestions)
  )
}

function isBorderlessMapPrecision(
  value: unknown
): value is NonNullable<QuizHistoryEntry['borderlessMapPrecision']> {
  if (!value || typeof value !== 'object') return false
  const precision = value as Record<string, unknown>
  return (
    typeof precision.total === 'number' &&
    Number.isFinite(precision.total) &&
    precision.total >= 0 &&
    typeof precision.samples === 'number' &&
    Number.isInteger(precision.samples) &&
    precision.samples > 0 &&
    precision.total <= precision.samples * 100
  )
}

export function loadQuizHistory(): QuizHistoryEntry[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return inMemoryQuizHistory
    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed)) return inMemoryQuizHistory
    inMemoryQuizHistory = parsed.filter(isHistoryEntry).slice(0, HISTORY_LIMIT)
    return inMemoryQuizHistory
  } catch {
    return inMemoryQuizHistory
  }
}

export function saveQuizHistoryEntry(entry: QuizHistoryEntry): QuizHistoryEntry[] {
  const updated = [entry, ...loadQuizHistory()].slice(0, HISTORY_LIMIT)
  inMemoryQuizHistory = updated
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // Keep the current session usable if local storage is full or unavailable.
  }
  return updated
}
