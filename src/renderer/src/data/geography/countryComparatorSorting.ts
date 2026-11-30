export type ComparatorSortDirection = 'asc' | 'desc'
export type ComparatorSortValue = number | string | null | undefined

function compareText(first: string, second: string, locale: string): number {
  return first.localeCompare(second, locale, { sensitivity: 'base', numeric: true })
}

export function sortComparatorCountries<T extends { name: string }>(
  countries: readonly T[],
  getValue: (country: T) => ComparatorSortValue,
  direction: ComparatorSortDirection,
  locale: string
): T[] {
  return [...countries].sort((first, second) => {
    const firstValue = getValue(first)
    const secondValue = getValue(second)
    const firstMissing = firstValue === null || firstValue === undefined || firstValue === ''
    const secondMissing = secondValue === null || secondValue === undefined || secondValue === ''

    if (firstMissing !== secondMissing) return firstMissing ? 1 : -1

    if (!firstMissing && !secondMissing) {
      const valueOrder =
        typeof firstValue === 'number' && typeof secondValue === 'number'
          ? firstValue - secondValue
          : compareText(String(firstValue), String(secondValue), locale)
      if (valueOrder !== 0) return direction === 'asc' ? valueOrder : -valueOrder
    }

    return compareText(first.name, second.name, locale)
  })
}

export function sortComparatorCountriesByCategoryPriority<T extends { name: string }>(
  countries: readonly T[],
  getCategories: (country: T) => readonly string[],
  categoryPriority: readonly string[],
  locale: string
): T[] {
  const categoriesByCountry = new Map(
    countries.map((country) => [
      country,
      [...getCategories(country)].sort((first, second) => compareText(first, second, locale))
    ])
  )

  return [...countries].sort((first, second) => {
    const firstCategories = categoriesByCountry.get(first) ?? []
    const secondCategories = categoriesByCountry.get(second) ?? []
    const getPriority = (categories: readonly string[]): number => {
      for (const priority of categoryPriority) {
        if (categories.some((category) => compareText(category, priority, locale) === 0))
          return categoryPriority.indexOf(priority)
      }
      return Number.POSITIVE_INFINITY
    }
    const firstPriority = getPriority(firstCategories)
    const secondPriority = getPriority(secondCategories)

    if (firstPriority !== secondPriority) return firstPriority - secondPriority
    if (firstCategories.length === 0 || secondCategories.length === 0) {
      if (firstCategories.length !== secondCategories.length)
        return firstCategories.length === 0 ? 1 : -1
    }

    const categoryCount = Math.min(firstCategories.length, secondCategories.length)
    for (let index = 0; index < categoryCount; index += 1) {
      const categoryOrder = compareText(firstCategories[index], secondCategories[index], locale)
      if (categoryOrder !== 0) return categoryOrder
    }
    if (firstCategories.length !== secondCategories.length)
      return firstCategories.length - secondCategories.length

    return compareText(first.name, second.name, locale)
  })
}
