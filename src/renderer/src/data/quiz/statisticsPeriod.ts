import type {
  CountryModeStats,
  CountryQuizStats,
  CountryQuizStatsByAlpha2
} from './countryQuizStats.ts'
import type { QuizHistoryEntry, QuizHistoryQuestion } from './quizHistory.ts'
import type { QuizMode } from './progress.ts'

export const statisticsPeriods = ['today', 'week', 'month', 'global'] as const
export type StatisticsPeriod = (typeof statisticsPeriods)[number]

const modes: QuizMode[] = ['flags', 'capitals', 'custom', 'knowledge', 'estimation', 'draw-borders']

export function getStatisticsPeriodStart(
  period: Exclude<StatisticsPeriod, 'global'>,
  now: Date
): Date {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (period === 'week') {
    const daysSinceMonday = (start.getDay() + 6) % 7
    start.setDate(start.getDate() - daysSinceMonday)
  }
  if (period === 'month') start.setDate(1)
  return start
}

export function filterQuizHistoryByPeriod(
  history: readonly QuizHistoryEntry[],
  period: StatisticsPeriod,
  now = new Date()
): QuizHistoryEntry[] {
  if (period === 'global') return [...history]
  const start = getStatisticsPeriodStart(period, now).getTime()
  return history.filter((entry) => {
    const completedAt = new Date(entry.completedAt).getTime()
    return Number.isFinite(completedAt) && completedAt >= start && completedAt <= now.getTime()
  })
}

function emptyMetric(): CountryModeStats {
  return { answered: 0, correct: 0, pointsEarned: 0, pointsPossible: 0 }
}

function emptyCountry(): CountryQuizStats {
  return {
    ...emptyMetric(),
    byMode: Object.fromEntries(modes.map((mode) => [mode, emptyMetric()])) as Record<
      QuizMode,
      CountryModeStats
    >,
    byAnswer: {}
  }
}

function getAnswerIds(entry: QuizHistoryEntry, question: QuizHistoryQuestion): string[] {
  const recorded = question.answerResults?.map(({ id }) => id).filter(Boolean) ?? []
  if (recorded.length) return [...new Set(recorded)]
  if (entry.mode === 'flags' || entry.simple?.category === 'flag') return ['flag']
  if (entry.mode === 'capitals' || entry.simple?.category === 'capital') return ['capital']
  if (entry.simple?.category === 'country') return ['countryOnMap']
  if (entry.configuration?.answers.length) {
    const mapped = entry.configuration.answers.map((id) => {
      const knowledgeIds: Record<string, string> = {
        officialLanguage: 'knowledge:language',
        currency: 'knowledge:currency',
        webDomain: 'knowledge:web-domain',
        highestPoint: 'knowledge:summits',
        summits: 'knowledge:summits',
        majorCities: 'knowledge:city',
        majorRivers: 'knowledge:majorRivers'
      }
      return knowledgeIds[id] ?? id
    })
    return mapped.length === 1 ? mapped : []
  }
  return []
}

function addAnswerMetric(metric: CountryModeStats, correct: boolean, pointsEarned: number): void {
  metric.answered += 1
  if (correct) metric.correct += 1
  metric.pointsEarned += Math.max(0, Math.min(1, pointsEarned))
  metric.pointsPossible += 1
}

export function buildCountryQuizStatsFromHistory(
  history: readonly QuizHistoryEntry[]
): CountryQuizStatsByAlpha2 {
  const result: CountryQuizStatsByAlpha2 = {}
  for (const entry of history) {
    if (entry.mode === 'estimation' || entry.mode === 'draw-borders') continue
    for (const question of entry.questions) {
      const alpha2 = question.alpha2?.toUpperCase()
      if (!alpha2 || !/^[A-Z]{2}$/.test(alpha2) || question.status === 'not-reached') continue
      const country = (result[alpha2] ??= emptyCountry())
      const pointsEarned = question.answerResults?.length
        ? question.answerResults.reduce((sum, answer) => sum + answer.pointsEarned, 0) /
          question.answerResults.length
        : Math.max(0, Math.min(1, question.points))
      addAnswerMetric(country, question.correct, pointsEarned)
      const modeMetric = country.byMode[entry.mode]
      if (modeMetric) addAnswerMetric(modeMetric, question.correct, pointsEarned)

      const answerIds = getAnswerIds(entry, question)
      const answers = question.answerResults ?? []
      for (const id of answerIds) {
        const answerResult = answers.find((answer) => answer.id === id)
        const metric = (country.byAnswer[id] ??= emptyMetric())
        addAnswerMetric(
          metric,
          answerResult?.correct ?? question.correct,
          answerResult?.pointsEarned ?? pointsEarned
        )
      }
    }
  }
  return result
}
