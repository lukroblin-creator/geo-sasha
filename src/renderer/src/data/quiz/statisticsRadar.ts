import type { CountryQuizStatsByAlpha2, CountryModeStats } from './countryQuizStats.ts'

export type StatisticsRadarDimension = {
  id: string
  label: string
  answerIds: string[]
}

export type StatisticsRadarScore = {
  id: string
  label: string
  answered: number
  pointsEarned: number
  pointsPossible: number
  rate: number | null
}

export type StatisticsRadarPoint = { x: number; y: number }
export type StatisticsRadarCurveSegment = {
  fromIndex: number
  toIndex: number
  start: StatisticsRadarPoint
  control1: StatisticsRadarPoint
  control2: StatisticsRadarPoint
  end: StatisticsRadarPoint
  path: string
}
export type StatisticsRadarCurve = {
  path: string
  segments: StatisticsRadarCurveSegment[]
}

function formatPoint({ x, y }: StatisticsRadarPoint): string {
  return `${Number(x.toFixed(3))},${Number(y.toFixed(3))}`
}

/** Builds a closed Catmull–Rom curve, represented by smooth cubic Bézier edges. */
export function createClosedStatisticsRadarCurve(
  points: readonly StatisticsRadarPoint[]
): StatisticsRadarCurve | null {
  if (points.length < 3 || points.some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y)))
    return null

  const segments = points.map((start, fromIndex) => {
    const toIndex = (fromIndex + 1) % points.length
    const previous = points[(fromIndex - 1 + points.length) % points.length]!
    const end = points[toIndex]!
    const next = points[(toIndex + 1) % points.length]!
    const control1 = {
      x: start.x + (end.x - previous.x) / 6,
      y: start.y + (end.y - previous.y) / 6
    }
    const control2 = {
      x: end.x - (next.x - start.x) / 6,
      y: end.y - (next.y - start.y) / 6
    }
    return {
      fromIndex,
      toIndex,
      start,
      control1,
      control2,
      end,
      path: `M ${formatPoint(start)} C ${formatPoint(control1)} ${formatPoint(control2)} ${formatPoint(end)}`
    }
  })

  const path = `${segments
    .map(
      ({ start, control1, control2, end }, index) =>
        `${index === 0 ? `M ${formatPoint(start)}` : ''} C ${formatPoint(control1)} ${formatPoint(control2)} ${formatPoint(end)}`
    )
    .join(' ')} Z`
  return { path, segments }
}

/** Keeps measurable runs connected while leaving a real gap for every ND category. */
export function createPartialStatisticsRadarCurveSegments(
  points: readonly (StatisticsRadarPoint | null)[]
): StatisticsRadarCurveSegment[] {
  if (points.length < 2) return []

  return points.flatMap((start, fromIndex) => {
    const toIndex = (fromIndex + 1) % points.length
    const end = points[toIndex]
    if (!start || !end) return []

    const previousCandidate = points[(fromIndex - 1 + points.length) % points.length]
    const nextCandidate = points[(toIndex + 1) % points.length]
    const previous = previousCandidate ?? {
      x: 2 * start.x - end.x,
      y: 2 * start.y - end.y
    }
    const next = nextCandidate ?? {
      x: 2 * end.x - start.x,
      y: 2 * end.y - start.y
    }
    const control1 = {
      x: start.x + (end.x - previous.x) / 6,
      y: start.y + (end.y - previous.y) / 6
    }
    const control2 = {
      x: end.x - (next.x - start.x) / 6,
      y: end.y - (next.y - start.y) / 6
    }
    return [
      {
        fromIndex,
        toIndex,
        start,
        control1,
        control2,
        end,
        path: `M ${formatPoint(start)} C ${formatPoint(control1)} ${formatPoint(control2)} ${formatPoint(end)}`
      }
    ]
  })
}

const reliableSampleCount = 50

/** Sample volume only: this must stay independent from the score rate. */
export function getStatisticsRadarReliabilityColor(answered: number): string {
  if (!Number.isFinite(answered) || answered <= 0) return '#75808c'
  const progress = Math.min(1, Math.log(answered) / Math.log(reliableSampleCount))
  const hue = Math.round(progress * 120)
  return `hsl(${hue} 72% 48%)`
}

export const statisticsRadarDimensions: StatisticsRadarDimension[] = [
  { id: 'territory', label: 'Territoire', answerIds: ['countryOnMap'] },
  { id: 'capital', label: 'Capitale', answerIds: ['capital', 'knowledge:capital'] },
  { id: 'flag', label: 'Drapeau', answerIds: ['flag'] },
  { id: 'mountain', label: 'Montagnes', answerIds: ['knowledge:mountain', 'knowledge:summits'] },
  { id: 'river', label: 'Fleuves', answerIds: ['knowledge:majorRivers', 'majorRivers'] },
  { id: 'marine', label: 'Mers et océans', answerIds: ['marine'] },
  { id: 'currency', label: 'Devise', answerIds: ['knowledge:currency'] },
  { id: 'language', label: 'Langue', answerIds: ['knowledge:language'] },
  { id: 'city', label: 'Ville', answerIds: ['knowledge:city', 'knowledge:largest-city'] },
  { id: 'web-domain', label: 'Extension web', answerIds: ['knowledge:web-domain'] }
]

const emptyMetric = (): CountryModeStats => ({
  answered: 0,
  correct: 0,
  pointsEarned: 0,
  pointsPossible: 0
})

export function calculateStatisticsRadarScores(
  stats: CountryQuizStatsByAlpha2,
  dimensions: readonly StatisticsRadarDimension[]
): StatisticsRadarScore[] {
  return dimensions.map((dimension) => {
    const totals = Object.values(stats).reduce((sum, country) => {
      for (const answerId of dimension.answerIds) {
        const metric = country.byAnswer[answerId]
        if (metric) {
          sum.answered += metric.answered
          sum.pointsEarned += metric.pointsEarned
          sum.pointsPossible += metric.pointsPossible
        }
      }
      return sum
    }, emptyMetric())
    return {
      id: dimension.id,
      label: dimension.label,
      answered: totals.answered,
      pointsEarned: totals.pointsEarned,
      pointsPossible: totals.pointsPossible,
      rate: totals.pointsPossible > 0 ? totals.pointsEarned / totals.pointsPossible : null
    }
  })
}
