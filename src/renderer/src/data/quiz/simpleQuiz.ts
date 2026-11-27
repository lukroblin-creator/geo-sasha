import countryExplorationData from './countryExplorationData.json' with { type: 'json' }
import { getContinentIdForCountry, type QuizRegion } from './countryContinents.ts'

type CountryAreaRecord = {
  alpha2: string
  metrics?: { areaKm2?: number }
}

export type SimpleQuizDifficulty = 'easy' | 'medium' | 'expert'
export type SimpleQuizCategory = 'country' | 'capital' | 'flag' | 'marine'
export type SimpleQuizPlayStyle = 'find' | 'eliminate' | 'choices'

const areaByAlpha2 = new Map(
  (countryExplorationData.countries as CountryAreaRecord[])
    .filter(
      (country) => Number.isFinite(country.metrics?.areaKm2) && (country.metrics?.areaKm2 ?? 0) > 0
    )
    .map((country) => [country.alpha2.toUpperCase(), country.metrics!.areaKm2!])
)

const difficultyFractions: Record<SimpleQuizDifficulty, number> = {
  easy: 0.2,
  medium: 0.5,
  expert: 1
}

export function getSimpleQuizCountryPool(
  alpha2s: readonly string[],
  region: QuizRegion,
  difficulty: SimpleQuizDifficulty
): string[] {
  const countries = alpha2s
    .map((alpha2) => ({
      alpha2: alpha2.toUpperCase(),
      // Keep every catalogued country in Expert; entries without an area rank last.
      area: areaByAlpha2.get(alpha2.toUpperCase()) ?? 0
    }))
    .filter((country) => region === 'world' || getContinentIdForCountry(country.alpha2) === region)
    .sort((first, second) => second.area - first.area || first.alpha2.localeCompare(second.alpha2))

  const count = Math.max(1, Math.ceil(countries.length * difficultyFractions[difficulty]))
  return countries.slice(0, count).map(({ alpha2 }) => alpha2)
}

export type SimpleQuizChoice = { alpha2: string; name: string }

export function createSimpleQuizChoices(
  correctAlpha2: string,
  eligibleAlpha2s: readonly string[],
  requestedCount: number,
  localizedNames: ReadonlyMap<string, string>,
  random: () => number = Math.random
): SimpleQuizChoice[] {
  const correct = correctAlpha2.toUpperCase()
  const candidates = [...new Set(eligibleAlpha2s.map((alpha2) => alpha2.toUpperCase()))].filter(
    (alpha2) => alpha2 !== correct
  )
  for (let index = candidates.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    ;[candidates[index], candidates[swapIndex]] = [candidates[swapIndex], candidates[index]]
  }
  const selected = [correct, ...candidates.slice(0, Math.max(1, requestedCount) - 1)]
  for (let index = selected.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    ;[selected[index], selected[swapIndex]] = [selected[swapIndex], selected[index]]
  }
  return selected.map((alpha2) => ({
    alpha2,
    name: localizedNames.get(alpha2) ?? alpha2
  }))
}
