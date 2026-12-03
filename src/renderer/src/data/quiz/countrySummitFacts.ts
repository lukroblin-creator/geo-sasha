import { normalizeQuizAnswer } from './quizAnswerMatching.ts'

export type CountrySummitRecord = {
  name: string
  elevationMeters: number | null
}

export function getCountrySummitFacts(
  mountains: readonly CountrySummitRecord[],
  language: string
): { displayValues: string[]; answerValues: string[]; factKeys: string[] } {
  const displayValues = mountains
    .filter((mountain) => mountain.name.trim())
    .slice(0, 8)
    .map((mountain) =>
      mountain.elevationMeters
        ? `${mountain.name} · ${mountain.elevationMeters.toLocaleString(language)} m`
        : mountain.name
    )
  const answerValues = mountains
    .filter((mountain) => mountain.name.trim())
    .slice(0, 8)
    .map(({ name }) => name)

  return {
    displayValues,
    answerValues,
    factKeys: answerValues.map(normalizeQuizAnswer)
  }
}
