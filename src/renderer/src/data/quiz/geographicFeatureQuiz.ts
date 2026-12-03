import type { Geometry } from 'geojson'
import pointOnFeature from '@turf/point-on-feature'
import riverLabelData from '../geography/physical/riverLabels.json' with { type: 'json' }
import mountainPeakData from '../geography/physical/mountainPeaks.json' with { type: 'json' }
import { mountainRanges } from '../geography/physical/mountainRanges.ts'
import {
  createSimpleMarineQuizQuestions,
  type SimpleMarineQuizQuestion
} from './simpleMarineQuiz.ts'
import type { SimpleQuizDifficulty } from './simpleQuiz.ts'
import { getQuizRegionFocusBounds, type QuizRegion } from './countryContinents.ts'
import { getCapitalAnswerCorrection, normalizeQuizAnswer } from './quizAnswerMatching.ts'

export type GeographicFeatureQuizKind = 'mountains' | 'summits' | 'rivers' | 'marine'
export type GeographicFeatureAnswerStyle = 'choices' | 'text' | 'map'

export type GeographicFeatureQuizQuestion = {
  id: string
  name: string
  kind: 'range' | 'summit' | 'river' | 'sea' | 'ocean'
  longitude: number
  latitude: number
  rank: number
  geometry?: Geometry
}

type RiverLabelRecord = {
  name: string
  nameEn: string
  nameEs: string
  rank: number
  coordinates: [number, number]
}

type MountainPeakRecord = {
  properties: {
    name: string
    nameEn: string
    nameEs: string
    elevation: number | null
    rank: number
  }
  geometry: { coordinates: [number, number] }
}

type AppLanguage = 'fr' | 'en' | 'es'

const difficultyFraction: Record<SimpleQuizDifficulty, number> = {
  easy: 0.2,
  medium: 0.5,
  expert: 1
}

function normalizedLongitude(longitude: number, center: number): number {
  let result = longitude
  while (result - center > 180) result -= 360
  while (result - center < -180) result += 360
  return result
}

function pointInRegion(longitude: number, latitude: number, region: QuizRegion): boolean {
  const bounds = getQuizRegionFocusBounds(region)
  if (!bounds) return true
  const centerLongitude = (bounds[0][0] + bounds[1][0]) / 2
  const adjustedLongitude = normalizedLongitude(longitude, centerLongitude)
  return (
    adjustedLongitude >= bounds[0][0] &&
    adjustedLongitude <= bounds[1][0] &&
    latitude >= bounds[0][1] &&
    latitude <= bounds[1][1]
  )
}

function takeByDifficulty<T>(
  entries: T[],
  difficulty: SimpleQuizDifficulty,
  tieBreaker: (first: T, second: T) => number
): T[] {
  const sorted = [...entries].sort(tieBreaker)
  return sorted.slice(0, Math.max(1, Math.ceil(sorted.length * difficultyFraction[difficulty])))
}

function localized(value: { fr: string; en: string; es?: string }, language: AppLanguage): string {
  return value[language] ?? value.en
}

function createMountainQuestions(
  region: QuizRegion,
  difficulty: SimpleQuizDifficulty,
  language: AppLanguage
): GeographicFeatureQuizQuestion[] {
  const ranges = mountainRanges
    .filter((range) => pointInRegion(range.center[0], range.center[1], region))
    .map((range) => ({
      id: `range:${range.id}`,
      name: localized(range.name, language),
      kind: 'range' as const,
      longitude: range.center[0],
      latitude: range.center[1],
      rank: range.lengthKm ?? 0
    }))
  return takeByDifficulty(ranges, difficulty, (first, second) => second.rank - first.rank)
}

function createRiverQuestions(
  region: QuizRegion,
  difficulty: SimpleQuizDifficulty,
  language: AppLanguage
): GeographicFeatureQuizQuestion[] {
  const rivers = (riverLabelData.features as RiverLabelRecord[])
    .filter((river) => pointInRegion(river.coordinates[0], river.coordinates[1], region))
    .map((river) => ({
      id: `river:${river.name.toLocaleLowerCase()}`,
      name: language === 'fr' ? river.name : language === 'es' ? river.nameEs : river.nameEn,
      kind: 'river' as const,
      longitude: river.coordinates[0],
      latitude: river.coordinates[1],
      rank: river.rank
    }))
    .filter((river) => river.name.trim())
  const uniqueRivers = [...new Map(rivers.map((river) => [river.id, river])).values()]
  return takeByDifficulty(uniqueRivers, difficulty, (first, second) => first.rank - second.rank)
}

function createSummitQuestions(
  region: QuizRegion,
  difficulty: SimpleQuizDifficulty,
  language: AppLanguage
): GeographicFeatureQuizQuestion[] {
  const peaks = (mountainPeakData.features as unknown as MountainPeakRecord[])
    .filter(({ geometry }) =>
      pointInRegion(geometry.coordinates[0], geometry.coordinates[1], region)
    )
    .map((peak) => ({
      id: `mountain:${peak.properties.name.toLocaleLowerCase()}`,
      name:
        language === 'fr'
          ? peak.properties.name
          : language === 'es'
            ? peak.properties.nameEs
            : peak.properties.nameEn,
      kind: 'summit' as const,
      longitude: peak.geometry.coordinates[0],
      latitude: peak.geometry.coordinates[1],
      rank: peak.properties.rank * 1_000_000 + (peak.properties.elevation ?? 0)
    }))
    .filter((peak) => peak.name.trim())
  const uniquePeaks = [...new Map(peaks.map((peak) => [peak.id, peak])).values()]
  return takeByDifficulty(uniquePeaks, difficulty, (first, second) => second.rank - first.rank)
}

function createMarineQuestions(
  region: QuizRegion,
  difficulty: SimpleQuizDifficulty,
  language: AppLanguage
): GeographicFeatureQuizQuestion[] {
  return createSimpleMarineQuizQuestions(region, difficulty, language).flatMap(
    (question: SimpleMarineQuizQuestion) => {
      const { geometry } = pointOnFeature({
        type: 'Feature',
        properties: {},
        geometry: question.geometry
      })
      const [longitude, latitude] = geometry.coordinates
      return [
        {
          id: question.id,
          name: question.name,
          kind: question.kind as 'sea' | 'ocean',
          longitude,
          latitude,
          rank: question.areaKm2,
          geometry: question.geometry
        }
      ]
    }
  )
}

export function createGeographicFeatureQuestions(
  kind: GeographicFeatureQuizKind,
  region: QuizRegion,
  difficulty: SimpleQuizDifficulty,
  language: AppLanguage
): GeographicFeatureQuizQuestion[] {
  if (kind === 'mountains') return createMountainQuestions(region, difficulty, language)
  if (kind === 'summits') return createSummitQuestions(region, difficulty, language)
  if (kind === 'rivers') return createRiverQuestions(region, difficulty, language)
  return createMarineQuestions(region, difficulty, language)
}

export function getGeographicFeatureChoices(
  question: GeographicFeatureQuizQuestion,
  questions: readonly GeographicFeatureQuizQuestion[],
  count: number,
  random: () => number = Math.random
): GeographicFeatureQuizQuestion[] {
  const candidates = questions.filter((candidate) => candidate.id !== question.id)
  for (let index = candidates.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1))
    ;[candidates[index], candidates[swap]] = [candidates[swap]!, candidates[index]!]
  }
  const choices = [question, ...candidates.slice(0, Math.max(0, count - 1))]
  for (let index = choices.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1))
    ;[choices[index], choices[swap]] = [choices[swap]!, choices[index]!]
  }
  return choices
}

export function geographicFeatureTextAnswerMatches(answer: string, expected: string): boolean {
  const normalized = normalizeQuizAnswer(answer)
  if (!normalized) return false
  if (normalized === normalizeQuizAnswer(expected)) return true
  return getCapitalAnswerCorrection(answer, [expected], expected) !== null
}
