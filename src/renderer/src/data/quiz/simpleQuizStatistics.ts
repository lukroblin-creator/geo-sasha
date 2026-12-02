import type { QuizHistoryEntry, QuizHistorySimpleSettings } from './quizHistory.ts'
import type { QuizRegion } from './countryContinents.ts'
import type { SimpleQuizCategory, SimpleQuizDifficulty, SimpleQuizPlayStyle } from './simpleQuiz.ts'

export type SimpleQuizStatisticsFilters = {
  category: SimpleQuizCategory | 'all'
  playStyle: SimpleQuizPlayStyle | 'all'
  region: QuizRegion | 'all'
  difficulty: SimpleQuizDifficulty | 'all'
  territoryScope?: 'all' | 'countries' | 'with-territories'
}

export type SimpleQuizStatistics = {
  entries: QuizHistoryEntry[]
  completedGames: number
  averageScorePercent: number | null
  bestScorePercent: number | null
  latestScorePercent: number | null
}

export function getSimpleQuizStatistics(
  history: readonly QuizHistoryEntry[],
  filters: SimpleQuizStatisticsFilters
): SimpleQuizStatistics {
  const entries = history
    .filter((entry) => matchesSimpleQuizFilters(entry.simple, filters))
    .sort((first, second) => second.completedAt.localeCompare(first.completedAt))
  const percentages = entries
    .filter((entry) => entry.total > 0)
    .map((entry) => (entry.score / entry.total) * 100)

  return {
    entries,
    completedGames: entries.length,
    averageScorePercent: percentages.length
      ? percentages.reduce((sum, value) => sum + value, 0) / percentages.length
      : null,
    bestScorePercent: percentages.length ? Math.max(...percentages) : null,
    latestScorePercent: percentages[0] ?? null
  }
}

function matchesSimpleQuizFilters(
  settings: QuizHistorySimpleSettings | undefined,
  filters: SimpleQuizStatisticsFilters
): boolean {
  return Boolean(
    settings &&
    (filters.category === 'all' || settings.category === filters.category) &&
    (filters.playStyle === 'all' || settings.playStyle === filters.playStyle) &&
    (filters.region === 'all' || settings.region === filters.region) &&
    (filters.difficulty === 'all' || settings.difficulty === filters.difficulty) &&
    ((filters.territoryScope ?? 'all') === 'all' ||
      Boolean(settings.includeTerritories) === (filters.territoryScope === 'with-territories'))
  )
}
