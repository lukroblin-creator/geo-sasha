import { useMemo, useState } from 'react'
import { useLanguage } from '../data/i18n'

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .trim()
}

export function ComparatorCategoryOrderEditor({
  availableCategories,
  orderedCategories,
  onOrderChange
}: {
  availableCategories: string[]
  orderedCategories: string[]
  onOrderChange: (nextOrder: string[]) => void
}): React.JSX.Element {
  const { t } = useLanguage()
  const [search, setSearch] = useState('')
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0)
  const normalizedSearch = normalizeSearch(search)
  const suggestions = useMemo(
    () =>
      normalizedSearch
        ? availableCategories
            .filter(
              (category) =>
                !orderedCategories.includes(category) &&
                normalizeSearch(category).includes(normalizedSearch)
            )
            .slice(0, 8)
        : [],
    [availableCategories, normalizedSearch, orderedCategories]
  )
  const highlightedIndex = Math.min(activeSuggestionIndex, Math.max(suggestions.length - 1, 0))
  const addCategory = (category: string): void => {
    onOrderChange([...orderedCategories, category])
    setSearch('')
    setActiveSuggestionIndex(0)
  }
  const moveCategory = (index: number, offset: -1 | 1): void => {
    const nextIndex = index + offset
    if (nextIndex < 0 || nextIndex >= orderedCategories.length) return
    const nextOrder = [...orderedCategories]
    const [category] = nextOrder.splice(index, 1)
    if (category === undefined) return
    nextOrder.splice(nextIndex, 0, category)
    onOrderChange(nextOrder)
  }
  const selectHighlightedSuggestion = (): void => {
    const category = suggestions[highlightedIndex]
    if (category) addCategory(category)
  }

  return (
    <section
      className="country-comparator-category-order"
      aria-label={t('Ordre personnalisé des valeurs')}
    >
      <div className="country-comparator-category-order-search">
        <label htmlFor="country-comparator-category-search">
          {t('Ajouter une valeur à l’ordre')}
        </label>
        <input
          id="country-comparator-category-search"
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={suggestions.length > 0}
          aria-controls="country-comparator-category-suggestions"
          aria-activedescendant={
            suggestions.length > 0
              ? `country-comparator-category-option-${highlightedIndex}`
              : undefined
          }
          autoComplete="off"
          placeholder={t('Rechercher une valeur…')}
          value={search}
          onChange={(event) => {
            setSearch(event.currentTarget.value)
            setActiveSuggestionIndex(0)
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' && suggestions.length > 0) {
              event.preventDefault()
              setActiveSuggestionIndex((index) => Math.min(index + 1, suggestions.length - 1))
            } else if (event.key === 'ArrowUp' && suggestions.length > 0) {
              event.preventDefault()
              setActiveSuggestionIndex((index) => Math.max(index - 1, 0))
            } else if (event.key === 'Enter' && suggestions.length > 0) {
              event.preventDefault()
              selectHighlightedSuggestion()
            } else if (event.key === 'Escape') {
              setSearch('')
            }
          }}
        />
        {suggestions.length > 0 && (
          <ul
            id="country-comparator-category-suggestions"
            className="country-comparator-category-suggestions"
            role="listbox"
          >
            {suggestions.map((category, index) => (
              <li key={category}>
                <button
                  id={`country-comparator-category-option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={index === highlightedIndex}
                  className={index === highlightedIndex ? 'is-active' : undefined}
                  onPointerDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveSuggestionIndex(index)}
                  onClick={() => addCategory(category)}
                >
                  {category}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {orderedCategories.length > 0 ? (
        <ol className="country-comparator-category-order-list">
          {orderedCategories.map((category, index) => (
            <li key={category}>
              <span className="country-comparator-category-order-rank">{index + 1}</span>
              <span className="country-comparator-category-order-name">{category}</span>
              <button
                type="button"
                aria-label={`${t('Monter cette valeur')} : ${category}`}
                title={t('Monter cette valeur')}
                disabled={index === 0}
                onClick={() => moveCategory(index, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={`${t('Descendre cette valeur')} : ${category}`}
                title={t('Descendre cette valeur')}
                disabled={index === orderedCategories.length - 1}
                onClick={() => moveCategory(index, 1)}
              >
                ↓
              </button>
              <button
                type="button"
                aria-label={`${t('Retirer cette valeur')} : ${category}`}
                title={t('Retirer cette valeur')}
                onClick={() => onOrderChange(orderedCategories.filter((item) => item !== category))}
              >
                ×
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="country-comparator-category-order-empty">
          {t('Aucune valeur prioritaire : les groupes restent classés par ordre alphabétique.')}
        </p>
      )}
      <p className="country-comparator-category-order-hint">
        {t('Les valeurs non classées suivent dans l’ordre alphabétique.')}
      </p>
    </section>
  )
}
