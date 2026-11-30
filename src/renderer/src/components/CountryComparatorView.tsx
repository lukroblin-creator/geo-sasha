import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AppModeSwitcher, type AppPrimaryMode } from './AppModeSwitcher'
import { useLanguage } from '../data/i18n'
import { useKeyboardShortcut } from '../data/keyboardShortcuts'
import {
  flagHasAllColorFilters,
  flagNamedColorOptions,
  flagOutlineMatches,
  getFlagAspectRatio,
  getFlagBandCounts,
  getFlagImageSource,
  getFlagOutline,
  type FlagColorFilter,
  type FlagNamedColorFilterId,
  type FlagPolygonDrawing,
  type FlagRatioRange
} from '../data/quiz/flagAssets'
import { FlagRatioFilter } from './FlagRatioFilter'
import { ComparatorCategoryOrderEditor } from './ComparatorCategoryOrderEditor'
import countryCatalog from '../data/quiz/countryCatalog.json'
import {
  explorationEconomicSources,
  getExplorationDetails,
  type ExplorationDetails
} from '../data/geography/exploration'
import type { ResourceIndustryFact, LocalizedResourceText } from '../data/geography/resources'
import {
  flattenComparatorQueryExpression,
  getComparatorQuerySuggestions,
  parseComparatorTextQuery,
  serializeComparatorQueryValue,
  serializeComparatorTruthRelation,
  type ComparatorQueryTarget
} from '../data/geography/countryComparatorTextQuery'
import {
  sortComparatorCountriesByCategoryPriority,
  sortComparatorCountries,
  type ComparatorSortDirection,
  type ComparatorSortValue
} from '../data/geography/countryComparatorSorting'
import { getSupplementalLanguageName } from '../data/geography/languageNames'

type CompareCountry = {
  alpha2: string
  name: string
  details: ExplorationDetails
}

type CompareFieldId =
  | 'flag'
  | 'capital'
  | 'continent'
  | 'area'
  | 'perimeter'
  | 'northSouth'
  | 'eastWest'
  | 'population'
  | 'territories'
  | 'officialLanguages'
  | 'regionalLanguages'
  | 'currencies'
  | 'salary'
  | 'webDomains'
  | 'writingSystems'
  | 'resources'
  | 'terrain'
  | 'cities'
  | 'highestPoint'
  | 'mountains'
  | 'lowestPoint'
  | 'rivers'
  | 'government'
  | 'music'
  | 'funFacts'
  | 'historicalFact'
  | 'sources'

type ComparatorSortChoice = {
  field: CompareFieldId | 'name'
  direction: ComparatorSortDirection | 'categories'
}

const multiCategorySortFields = new Set<CompareFieldId>([
  'territories',
  'officialLanguages',
  'regionalLanguages',
  'currencies',
  'webDomains',
  'writingSystems',
  'resources',
  'cities',
  'mountains',
  'rivers',
  'funFacts',
  'sources'
])

function parseComparatorSortChoice(value: string): ComparatorSortChoice {
  const [field, direction] = value.split(':')
  return {
    field: field as CompareFieldId | 'name',
    direction: direction === 'categories' ? 'categories' : direction === 'desc' ? 'desc' : 'asc'
  }
}

const compareFields: { id: CompareFieldId; label: string; numeric?: boolean }[] = [
  { id: 'flag', label: 'Drapeau' },
  { id: 'capital', label: 'Capitale' },
  { id: 'continent', label: 'Continent' },
  { id: 'area', label: 'Superficie', numeric: true },
  { id: 'perimeter', label: 'Périmètre', numeric: true },
  { id: 'northSouth', label: 'Étendue nord-sud', numeric: true },
  { id: 'eastWest', label: 'Étendue est-ouest', numeric: true },
  { id: 'population', label: 'Population', numeric: true },
  { id: 'territories', label: 'Territoires associés' },
  { id: 'officialLanguages', label: 'Langues officielles' },
  { id: 'regionalLanguages', label: 'Langues régionales reconnues' },
  { id: 'currencies', label: 'Devise' },
  { id: 'salary', label: 'Salaire médian mensuel des salariés' },
  { id: 'webDomains', label: 'Extension web du pays' },
  { id: 'writingSystems', label: 'Alphabet et systèmes d’écriture' },
  { id: 'resources', label: 'Ressources et industries' },
  { id: 'terrain', label: 'Relief majeur et caractère du terrain' },
  { id: 'cities', label: 'Grandes villes recensées' },
  { id: 'highestPoint', label: 'Point culminant' },
  { id: 'mountains', label: 'Sommets et reliefs majeurs recensés' },
  { id: 'lowestPoint', label: 'Point le plus bas' },
  { id: 'rivers', label: 'Fleuves majeurs' },
  { id: 'government', label: 'Régime politique' },
  { id: 'music', label: 'Style musical le plus écouté' },
  { id: 'funFacts', label: 'Anecdotes' },
  { id: 'historicalFact', label: 'Fait historique majeur' },
  { id: 'sources', label: 'Sources et date des données' }
]

type FilterTargetKind = 'text' | 'number' | 'flag'
type NumericOperator = 'lt' | 'gt' | 'eq' | 'lte' | 'gte' | 'between'
type TextOperator = 'contains' | 'equals'
type FilterTarget = {
  id: string
  field: CompareFieldId
  label: string
  kind: FilterTargetKind
  unit?: string
}
type ComparatorFilter = {
  id: string
  targetId: string
  negated: boolean
  operator: NumericOperator
  value: string
  upperValue: string
  textOperator: TextOperator
  textValue: string
  colorDraft: string
  flagColors: FlagColorFilter[]
  bandCount: number
  bandDirections: Array<'horizontal' | 'vertical' | 'oblique'>
  ratioRange: FlagRatioRange | null
  polygon: FlagPolygonDrawing | null
}

type ComparatorFilterRegion = 'both' | 'aOnly' | 'bOnly' | 'neither'
type ComparatorFilterGroup = { id: string; startFilterId: string; endFilterId: string }
type FilterEditorMode = 'bloc' | 'texte'
type ComparatorFilterExpressionToken =
  | { kind: 'value'; value: boolean }
  | { kind: 'operator'; regions: ComparatorFilterRegion[] }
  | { kind: 'open' | 'close' }
type ComparatorFilterOperation = {
  id: string
  label: string
  regions: ComparatorFilterRegion[]
}

const comparatorFilterOperations: ComparatorFilterOperation[] = [
  { id: 'intersection', label: 'Intersection · A et B', regions: ['both'] },
  { id: 'union', label: 'A + B · Union', regions: ['both', 'aOnly', 'bOnly'] },
  { id: 'aOnly', label: 'Différence · A sans B', regions: ['aOnly'] },
  { id: 'bOnly', label: 'Différence · B sans A', regions: ['bOnly'] },
  {
    id: 'symmetricDifference',
    label: 'Différence symétrique · A ou B, mais pas les deux',
    regions: ['aOnly', 'bOnly']
  },
  { id: 'neither', label: 'Ni A ni B', regions: ['neither'] },
  { id: 'notA', label: 'Complément de A · tout sauf A', regions: ['bOnly', 'neither'] },
  { id: 'notB', label: 'Complément de B · tout sauf B', regions: ['aOnly', 'neither'] },
  {
    id: 'notIntersection',
    label: 'Tout sauf l’intersection',
    regions: ['aOnly', 'bOnly', 'neither']
  },
  { id: 'all', label: 'Tous les pays', regions: ['both', 'aOnly', 'bOnly', 'neither'] },
  { id: 'none', label: 'Aucun pays', regions: [] }
]

const comparatorFilterRegions: { id: ComparatorFilterRegion; label: string }[] = [
  { id: 'both', label: 'A et B' },
  { id: 'aOnly', label: 'A seulement' },
  { id: 'bOnly', label: 'B seulement' },
  { id: 'neither', label: 'Ni A ni B' }
]

const simpleFilterRegions: Record<'union' | 'intersection', ComparatorFilterRegion[]> = {
  union: ['both', 'aOnly', 'bOnly'],
  intersection: ['both']
}

const additionalNumericFilterTargets: FilterTarget[] = [
  {
    id: 'populationDensity',
    field: 'population',
    label: 'Densité de population',
    kind: 'number',
    unit: 'hab./km²'
  },
  {
    id: 'territoryCount',
    field: 'territories',
    label: 'Nombre de territoires associés',
    kind: 'number'
  },
  {
    id: 'currencyEuroRate',
    field: 'currencies',
    label: 'Conversion des devises en euros',
    kind: 'number',
    unit: 'EUR / unité'
  },
  {
    id: 'cityPopulation',
    field: 'cities',
    label: 'Population des grandes villes',
    kind: 'number',
    unit: 'hab.'
  },
  {
    id: 'highestPointElevation',
    field: 'highestPoint',
    label: 'Altitude du point culminant',
    kind: 'number',
    unit: 'm'
  },
  {
    id: 'mountainElevation',
    field: 'mountains',
    label: 'Altitude des sommets recensés',
    kind: 'number',
    unit: 'm'
  },
  {
    id: 'lowestPointElevation',
    field: 'lowestPoint',
    label: 'Altitude du point le plus bas',
    kind: 'number',
    unit: 'm'
  },
  {
    id: 'musicRank',
    field: 'music',
    label: 'Classement musical',
    kind: 'number'
  },
  {
    id: 'musicSharePercent',
    field: 'music',
    label: 'Part d’écoute musicale',
    kind: 'number',
    unit: '%'
  }
]

const filterTextTargetLabels: Partial<Record<CompareFieldId, string>> = {
  highestPoint: 'Nom du point culminant',
  lowestPoint: 'Nom du point le plus bas'
}

const filterTargets: FilterTarget[] = compareFields.flatMap((field) => [
  {
    id: field.id,
    field: field.id,
    label: filterTextTargetLabels[field.id] ?? field.label,
    kind: (field.id === 'flag'
      ? 'flag'
      : field.numeric || field.id === 'salary'
        ? 'number'
        : 'text') as FilterTargetKind,
    unit:
      field.id === 'area'
        ? 'km²'
        : ['perimeter', 'northSouth', 'eastWest'].includes(field.id)
          ? 'km'
          : field.id === 'population'
            ? 'hab.'
            : field.id === 'salary'
              ? 'EUR / mois'
              : undefined
  },
  ...additionalNumericFilterTargets.filter((target) => target.field === field.id)
])

const numericOperators: { id: NumericOperator; label: string }[] = [
  { id: 'lt', label: 'inférieur à' },
  { id: 'gt', label: 'supérieur à' },
  { id: 'eq', label: 'égal à' },
  { id: 'lte', label: 'inférieur ou égal à' },
  { id: 'gte', label: 'supérieur ou égal à' },
  { id: 'between', label: 'compris entre' }
]

function createComparatorFilter(id: string, targetId = ''): ComparatorFilter {
  return {
    id,
    targetId,
    negated: false,
    operator: 'gt',
    value: '',
    upperValue: '',
    textOperator: 'contains',
    textValue: '',
    colorDraft: '#e53935',
    flagColors: [],
    bandCount: 0,
    bandDirections: [],
    ratioRange: null,
    polygon: null
  }
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .trim()
}

export function CountryComparatorView({
  onModeChange,
  onOpenStatistics,
  initialAlpha2 = []
}: {
  onModeChange: (mode: AppPrimaryMode) => void
  onOpenStatistics: () => void
  initialAlpha2?: string[]
}): React.JSX.Element {
  const { language, t } = useLanguage()
  const availableAlpha2 = new Set(countryCatalog.map((country) => country.alpha2))
  const [selectedAlpha2, setSelectedAlpha2] = useState<string[]>(() =>
    [...new Set(initialAlpha2.map((alpha2) => alpha2.toUpperCase()))].filter((alpha2) =>
      availableAlpha2.has(alpha2)
    )
  )
  const [filters, setFilters] = useState<ComparatorFilter[]>([])
  const [filterEditorMode, setFilterEditorMode] = useState<FilterEditorMode>('bloc')
  const [textFilterQuery, setTextFilterQuery] = useState('')
  const [isTextQueryHelpOpen, setIsTextQueryHelpOpen] = useState(false)
  const [textQueryConstant, setTextQueryConstant] = useState<boolean | null>(null)
  const [textFilterError, setTextFilterError] = useState<string | null>(null)
  const [textFilterNotice, setTextFilterNotice] = useState<string | null>(null)
  const [textSuggestionsOpen, setTextSuggestionsOpen] = useState(false)
  const [activeTextSuggestionIndex, setActiveTextSuggestionIndex] = useState(0)
  const textFilterInputRef = useRef<HTMLInputElement>(null)
  const textSuggestionsListRef = useRef<HTMLUListElement>(null)
  const textSuggestionsScrollFrameRef = useRef<number | null>(null)
  const textSuggestionsScrollSpeedRef = useRef(0)
  const textSuggestionsLastFrameTimeRef = useRef<number | null>(null)
  const [excludedFilteredAlpha2, setExcludedFilteredAlpha2] = useState<string[]>([])
  const [simpleFilterLogic, setSimpleFilterLogic] = useState<'union' | 'intersection'>('union')
  const [isAdvancedFilterOpen, setIsAdvancedFilterOpen] = useState(false)
  const [filterRelationOverrides, setFilterRelationOverrides] = useState<
    Record<string, ComparatorFilterRegion[]>
  >({})
  const [customRelationEditors, setCustomRelationEditors] = useState<Record<string, boolean>>({})
  const [filterGroups, setFilterGroups] = useState<ComparatorFilterGroup[]>([])
  const [groupStartFilterId, setGroupStartFilterId] = useState('')
  const [groupEndFilterId, setGroupEndFilterId] = useState('')
  const nextFilterId = useRef(0)
  const nextFilterGroupId = useRef(0)
  const [search, setSearch] = useState('')
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0)
  const [pendingCompareAlpha2, setPendingCompareAlpha2] = useState<string[]>([])
  const [fieldSearch, setFieldSearch] = useState('')
  const [activeFieldSuggestionIndex, setActiveFieldSuggestionIndex] = useState(0)
  const [fieldSearchIsOpen, setFieldSearchIsOpen] = useState(false)
  const [selectedFields, setSelectedFields] = useState<CompareFieldId[]>([
    'area',
    'population',
    'capital',
    'continent'
  ])
  const [sortChoice, setSortChoice] = useState('name:asc')
  const [categoryOrderByField, setCategoryOrderByField] = useState<
    Partial<Record<CompareFieldId, string[]>>
  >({})
  const queryTargets = useMemo<ComparatorQueryTarget[]>(
    () =>
      filterTargets.map((target) => ({
        id: target.id,
        label: t(target.label),
        kind: target.kind,
        aliases: [target.id, target.field]
      })),
    [t]
  )

  const countries = useMemo<CompareCountry[]>(() => {
    const countryNames = new Intl.DisplayNames([language], { type: 'region' })
    return countryCatalog
      .map((entry) => {
        return {
          alpha2: entry.alpha2,
          name: countryNames.of(entry.alpha2) ?? entry.countryName,
          details: getExplorationDetails(entry.sourceFeatureId, entry.countryName, null)
        }
      })
      .sort((a, b) => a.name.localeCompare(b.name, language))
  }, [language])

  const searchQuery = normalizeSearch(search)
  const fieldSearchQuery = normalizeSearch(fieldSearch)
  const fieldSuggestions = fieldSearchQuery
    ? compareFields
        .filter(
          (field) =>
            !selectedFields.includes(field.id) &&
            normalizeSearch(t(field.label)).startsWith(fieldSearchQuery)
        )
        .slice(0, 8)
    : []
  const highlightedFieldSuggestion =
    fieldSuggestions.length > 0
      ? fieldSuggestions[Math.min(activeFieldSuggestionIndex, fieldSuggestions.length - 1)]
      : undefined

  const toggleField = (field: CompareFieldId): void => {
    setSelectedFields((current) =>
      current.includes(field) ? current.filter((item) => item !== field) : [...current, field]
    )
  }

  const addCompareField = (field: CompareFieldId): void => {
    setSelectedFields((current) => (current.includes(field) ? current : [...current, field]))
    setFieldSearch('')
    setFieldSearchIsOpen(false)
  }

  const addCountry = (alpha2: string): void => {
    setSelectedAlpha2((current) => (current.includes(alpha2) ? current : [...current, alpha2]))
    setExcludedFilteredAlpha2((current) => current.filter((code) => code !== alpha2))
    setPendingCompareAlpha2((current) => current.filter((code) => code !== alpha2))
    setSearch('')
    setActiveSuggestionIndex(0)
  }

  const togglePendingCountry = (alpha2: string): void => {
    setPendingCompareAlpha2((current) =>
      current.includes(alpha2) ? current.filter((code) => code !== alpha2) : [...current, alpha2]
    )
  }

  const commitPendingCountries = (): void => {
    if (pendingCompareAlpha2.length === 0) return
    setSelectedAlpha2((current) => [...new Set([...current, ...pendingCompareAlpha2])])
    setExcludedFilteredAlpha2((current) =>
      current.filter((code) => !pendingCompareAlpha2.includes(code))
    )
    setPendingCompareAlpha2([])
    setSearch('')
    setActiveSuggestionIndex(0)
  }

  const locale = language === 'fr' ? 'fr-FR' : language === 'es' ? 'es-ES' : 'en-US'
  const formatNumber = (value: number, maximumFractionDigits = 0): string =>
    new Intl.NumberFormat(locale, { maximumFractionDigits }).format(value)

  const formatDate = (value: string): string =>
    new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
      new Date(`${value}T00:00:00Z`)
    )

  const formatMoney = (amount: number, currencyCode: string): string => {
    try {
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: currencyCode,
        maximumFractionDigits: 0
      }).format(amount)
    } catch {
      return `${formatNumber(amount)} ${currencyCode}`
    }
  }

  const formatEuroPerUnit = (amount: number): string =>
    new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'EUR',
      maximumSignificantDigits: 4
    }).format(amount)

  const localizedProfileText = useCallback(
    (value: { en: string; fr: string } | null | undefined): string =>
      value ? (language === 'fr' ? value.fr : value.en) : 'ND',
    [language]
  )

  const localizedResourceText = useCallback(
    (value: LocalizedResourceText): string => value[language] || value.fr,
    [language]
  )

  const getLanguageName = useCallback(
    (code: string, fallback: string): string => {
      try {
        const name = new Intl.DisplayNames([language], { type: 'language' }).of(code)
        return name && name.toLowerCase() !== code.toLowerCase()
          ? name
          : (getSupplementalLanguageName(code, language) ?? fallback)
      } catch {
        return getSupplementalLanguageName(code, language) ?? fallback
      }
    },
    [language]
  )

  const getCurrencyName = useCallback(
    (code: string, fallback: string): string => {
      try {
        const name = new Intl.DisplayNames([language], { type: 'currency' }).of(code)
        return name && name.toLowerCase() !== code.toLowerCase() ? name : fallback
      } catch {
        return fallback
      }
    },
    [language]
  )

  const getScriptName = useCallback(
    (code: string): string => {
      try {
        const name = new Intl.DisplayNames([language], { type: 'script' }).of(code)
        return name && name.toLowerCase() !== code.toLowerCase() ? name : code
      } catch {
        return code
      }
    },
    [language]
  )

  const getTextFilterValues = useCallback(
    (country: CompareCountry, targetId: string): string[] => {
      const details = country.details
      const field = filterTargets.find((target) => target.id === targetId)?.field
      if (!field || field === 'flag') return []
      if (field === 'capital') return details.capital ? [details.capital] : []
      if (field === 'continent') return details.continent ? [t(details.continent)] : []
      if (field === 'territories') return details.territories.map((territory) => territory.name)
      if (field === 'officialLanguages' || field === 'regionalLanguages') {
        const languages =
          field === 'officialLanguages'
            ? (details.culture?.officialLanguages ?? [])
            : (details.culture?.regionalLanguages ?? [])
        return languages.flatMap((item) => [
          item.canonicalCode === 'tzm'
            ? t('Tamazight (Amazigh)')
            : getLanguageName(item.canonicalCode, item.name),
          item.name,
          item.canonicalCode
        ])
      }
      if (field === 'currencies') {
        return (details.culture?.currencies ?? []).flatMap((currency) => [
          getCurrencyName(currency.code, currency.name),
          currency.name,
          currency.code,
          currency.symbol ?? ''
        ])
      }
      if (field === 'salary') {
        const earnings = details.medianMonthlyEarnings
        return earnings
          ? [earnings.currencyCode, earnings.sourceName ?? '', earnings.definition ?? '']
          : []
      }
      if (field === 'webDomains') return details.culture?.webDomains ?? []
      if (field === 'writingSystems') {
        return (details.culture?.writingSystems ?? []).flatMap((system) => [
          getScriptName(system.scriptCode),
          system.scriptCode,
          system.characters,
          system.example,
          system.exampleLanguageCode ?? ''
        ])
      }
      if (field === 'resources') {
        return details.resources.flatMap((industry) => [
          t(industry.label),
          industry.id,
          industry.sourceDetails,
          ...(industry.research
            ? [
                localizedResourceText(industry.research.importance ?? { fr: '', en: '', es: '' }),
                localizedResourceText(industry.research.production ?? { fr: '', en: '', es: '' }),
                localizedResourceText(industry.research.work ?? { fr: '', en: '', es: '' }),
                localizedResourceText(
                  industry.research.worldRank?.metric ?? { fr: '', en: '', es: '' }
                ),
                localizedResourceText(
                  industry.research.worldRank?.share ?? { fr: '', en: '', es: '' }
                )
              ]
            : []),
          ...(industry.industrialContext?.indicators?.flatMap((indicator) => [
            localizedResourceText(indicator.label),
            typeof indicator.value === 'string'
              ? indicator.value
              : localizedResourceText(indicator.value)
          ]) ?? [])
        ])
      }
      if (field === 'terrain') {
        const facts = details.profileFacts
        return facts
          ? [localizedProfileText(facts.terrain), localizedProfileText(facts.terrainCharacter)]
          : []
      }
      if (field === 'cities') return details.cities.map((city) => city.name)
      if (field === 'highestPoint' || field === 'lowestPoint') {
        const point =
          field === 'highestPoint'
            ? details.profileFacts?.highestPoint
            : details.profileFacts?.lowestPoint
        return point ? [localizedProfileText(point.name)] : []
      }
      if (field === 'mountains') return details.mountains.map((mountain) => mountain.name)
      if (field === 'rivers')
        return (details.profileFacts?.rivers ?? []).map((river) => localizedProfileText(river))
      if (field === 'government') {
        const facts = details.profileFacts
        const regime = facts?.politicalRegime
        return [
          localizedProfileText(facts?.governmentType),
          regime ? (language === 'fr' ? regime.label : regime.sourceLabel) : ''
        ]
      }
      if (field === 'music') {
        const music = details.profileFacts?.music
        return music
          ? [
              language === 'fr' ? music.genreFr : music.genre,
              music.secondGenre
                ? language === 'fr'
                  ? (music.secondGenreFr ?? '')
                  : music.secondGenre
                : '',
              localizedProfileText(music.sourceNote)
            ]
          : []
      }
      if (field === 'funFacts')
        return (details.profileFacts?.funFacts ?? []).map((fact) => localizedProfileText(fact))
      if (field === 'historicalFact')
        return [localizedProfileText(details.profileFacts?.historicalFact)]
      if (field === 'sources') {
        const facts = details.profileFacts
        return [
          details.populationSource,
          details.metricsSource ?? '',
          facts?.sourceUrl ?? '',
          ...(facts?.additionalSources?.flatMap((source) => [
            localizedProfileText(source.label),
            source.url
          ]) ?? []),
          ...details.resources.flatMap(
            (industry) => industry.research?.sources.map((source) => source.name) ?? []
          )
        ]
      }
      return []
    },
    [
      getCurrencyName,
      getLanguageName,
      getScriptName,
      language,
      localizedProfileText,
      localizedResourceText,
      t
    ]
  )

  const getNumericFilterValues = (country: CompareCountry, targetId: string): number[] => {
    const details = country.details
    if (targetId === 'area') return details.metrics ? [details.metrics.areaKm2] : []
    if (targetId === 'perimeter') return details.metrics ? [details.metrics.perimeterKm] : []
    if (targetId === 'northSouth') return details.metrics ? [details.metrics.northSouthKm] : []
    if (targetId === 'eastWest') return details.metrics ? [details.metrics.eastWestKm] : []
    if (targetId === 'population') return details.population === null ? [] : [details.population]
    if (targetId === 'populationDensity') {
      const area = details.metrics?.areaKm2
      return details.population !== null && area && area > 0 ? [details.population / area] : []
    }
    if (targetId === 'salary') {
      const earnings = details.medianMonthlyEarnings
      return earnings?.euroPerUnit === null || !earnings
        ? []
        : [earnings.amount * earnings.euroPerUnit]
    }
    if (targetId === 'highestPointElevation') {
      const elevation = details.profileFacts?.highestPoint?.elevationMeters
      return elevation === null || elevation === undefined ? [] : [elevation]
    }
    if (targetId === 'lowestPointElevation') {
      const elevation = details.profileFacts?.lowestPoint?.elevationMeters
      return elevation === null || elevation === undefined ? [] : [elevation]
    }
    if (targetId === 'territoryCount') return [details.territories.length]
    if (targetId === 'cityPopulation')
      return details.cities.map((city) => city.population).filter((value) => value > 0)
    if (targetId === 'mountainElevation')
      return details.mountains.flatMap((mountain) =>
        mountain.elevationMeters === null ? [] : [mountain.elevationMeters]
      )
    if (targetId === 'currencyEuroRate')
      return (details.culture?.currencies ?? []).flatMap((currency) =>
        currency.euroPerUnit == null ? [] : [currency.euroPerUnit]
      )
    if (targetId === 'musicRank' || targetId === 'musicSharePercent') {
      const music = details.profileFacts?.music
      if (!music) return []
      return targetId === 'musicRank'
        ? [music.rank, music.secondRank].filter(
            (value): value is number => value !== null && value !== undefined
          )
        : [music.sharePercent, music.secondSharePercent].filter(
            (value): value is number => value !== null && value !== undefined
          )
    }
    return []
  }

  const isFilterActive = (filter: ComparatorFilter): boolean => {
    const target = filterTargets.find((candidate) => candidate.id === filter.targetId)
    if (!target) return false
    if (target.kind === 'number') {
      const first = Number(filter.value)
      const second = Number(filter.upperValue)
      return (
        filter.value !== '' &&
        Number.isFinite(first) &&
        (filter.operator !== 'between' || (filter.upperValue !== '' && Number.isFinite(second)))
      )
    }
    if (target.kind === 'text') return filter.textValue.trim().length > 0
    return (
      filter.flagColors.length > 0 ||
      filter.bandCount > 0 ||
      filter.bandDirections.length > 0 ||
      filter.ratioRange !== null ||
      filter.polygon !== null
    )
  }

  const matchesFilter = (country: CompareCountry, filter: ComparatorFilter): boolean => {
    const target = filterTargets.find((candidate) => candidate.id === filter.targetId)
    if (!target) return false
    const matches = (): boolean => {
      if (target.kind === 'text') {
        const query = normalizeSearch(filter.textValue)
        return getTextFilterValues(country, target.id).some((value) => {
          const candidate = normalizeSearch(value)
          if (!candidate || candidate === 'nd') return false
          return filter.textOperator === 'equals' ? candidate === query : candidate.includes(query)
        })
      }
      if (target.kind === 'number') {
        const first = Number(filter.value)
        const second = Number(filter.upperValue)
        return getNumericFilterValues(country, target.id).some((value) => {
          if (filter.operator === 'lt') return value < first
          if (filter.operator === 'gt') return value > first
          if (filter.operator === 'eq') return value === first
          if (filter.operator === 'lte') return value <= first
          if (filter.operator === 'gte') return value >= first
          return value >= Math.min(first, second) && value <= Math.max(first, second)
        })
      }

      const alpha2 = country.details.flagAlpha2 ?? country.alpha2
      if (!flagHasAllColorFilters(alpha2, filter.flagColors)) return false
      const bands = getFlagBandCounts(alpha2)
      const matchesBands = filter.bandDirections.length
        ? filter.bandDirections.every((direction) =>
            filter.bandCount === 0 ? bands[direction] > 1 : bands[direction] === filter.bandCount
          )
        : filter.bandCount === 0 ||
          Math.max(bands.horizontal, bands.vertical, bands.oblique) === filter.bandCount
      if (!matchesBands) return false
      if (filter.polygon) return flagOutlineMatches(alpha2, filter.polygon)
      if (filter.ratioRange) {
        const ratio = getFlagAspectRatio(alpha2)?.ratio
        if (
          getFlagOutline(alpha2) ||
          ratio === undefined ||
          ratio < filter.ratioRange.minimum ||
          ratio > filter.ratioRange.maximum
        )
          return false
      }
      return true
    }
    const matched = matches()
    if (
      filter.negated &&
      ((target.kind === 'text' &&
        !getTextFilterValues(country, target.id).some((value) => {
          const candidate = normalizeSearch(value)
          return candidate.length > 0 && candidate !== 'nd'
        })) ||
        (target.kind === 'number' && getNumericFilterValues(country, target.id).length === 0))
    )
      return false
    return filter.negated ? !matched : matched
  }

  const filterOptionValues = useMemo(() => {
    const byTarget = new Map<string, string[]>()
    filterTargets
      .filter((target) => target.kind === 'text')
      .forEach((target) => {
        const values = new Map<string, string>()
        countries.forEach((country) => {
          getTextFilterValues(country, target.id).forEach((value) => {
            const trimmed = value.trim()
            const key = normalizeSearch(trimmed)
            if (key && key !== 'nd' && !values.has(key)) values.set(key, trimmed)
          })
        })
        byTarget.set(
          target.id,
          [...values.values()].sort((a, b) => a.localeCompare(b, language))
        )
      })
    return byTarget
  }, [countries, getTextFilterValues, language])

  const queryValueOptions = useMemo(() => {
    const values = new Map(filterOptionValues)
    filterTargets
      .filter((target) => target.kind === 'number')
      .forEach((target) => {
        values.set(
          target.id,
          [
            ...new Set(
              countries.flatMap((country) =>
                getNumericFilterValues(country, target.id).map((value) => String(value))
              )
            )
          ].sort((first, second) => Number(first) - Number(second))
        )
      })
    values.set(
      'flag',
      flagNamedColorOptions.map((option) => t(option.label))
    )
    values.set(
      'flag-shape',
      countries
        .filter((country) => getFlagOutline(country.details.flagAlpha2 ?? country.alpha2))
        .map((country) => country.name)
        .sort((first, second) => first.localeCompare(second, language))
    )
    values.set(
      'flag-band-count',
      [
        ...new Set(
          countries.flatMap((country) => {
            const counts = getFlagBandCounts(country.alpha2)
            return [counts.horizontal, counts.vertical, counts.oblique]
          })
        )
      ]
        .sort((first, second) => first - second)
        .map(String)
    )
    values.set(
      'flag-ratio',
      [
        ...new Set(
          countries.flatMap((country) => {
            const ratio = getFlagAspectRatio(country.alpha2)?.ratio
            return ratio === undefined ? [] : [ratio.toFixed(2)]
          })
        )
      ].sort((first, second) => Number(first) - Number(second))
    )
    return values
  }, [countries, filterOptionValues, language, t])
  const textFilterSuggestions =
    filterEditorMode === 'texte'
      ? getComparatorQuerySuggestions(textFilterQuery, queryTargets, queryValueOptions)
      : []
  const highlightedTextFilterSuggestion =
    textFilterSuggestions.length > 0
      ? textFilterSuggestions[Math.min(activeTextSuggestionIndex, textFilterSuggestions.length - 1)]
      : undefined

  useEffect(() => {
    if (!textSuggestionsOpen) return

    const closeSuggestionsOnOutsidePointer = (event: PointerEvent): void => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (
        textFilterInputRef.current?.contains(target) ||
        textSuggestionsListRef.current?.contains(target)
      )
        return

      setTextSuggestionsOpen(false)
    }

    document.addEventListener('pointerdown', closeSuggestionsOnOutsidePointer)
    return () => document.removeEventListener('pointerdown', closeSuggestionsOnOutsidePointer)
  }, [textSuggestionsOpen])

  useEffect(() => {
    if (textSuggestionsOpen) return
    if (textSuggestionsScrollFrameRef.current !== null) {
      cancelAnimationFrame(textSuggestionsScrollFrameRef.current)
      textSuggestionsScrollFrameRef.current = null
    }
    textSuggestionsScrollSpeedRef.current = 0
    textSuggestionsLastFrameTimeRef.current = null
  }, [textSuggestionsOpen])

  useEffect(
    () => () => {
      if (textSuggestionsScrollFrameRef.current !== null) {
        cancelAnimationFrame(textSuggestionsScrollFrameRef.current)
      }
    },
    []
  )

  useEffect(() => {
    const list = textSuggestionsListRef.current
    if (!list || !textSuggestionsOpen || textFilterSuggestions.length === 0) return

    if (activeTextSuggestionIndex === 0) {
      list.scrollTop = 0
      return
    }

    const selectedIndex = Math.min(activeTextSuggestionIndex, textFilterSuggestions.length - 1)
    const selected = list.querySelector<HTMLElement>(
      `#country-comparator-text-suggestion-${selectedIndex}`
    )
    if (!selected) return

    const listBounds = list.getBoundingClientRect()
    const selectedBounds = selected.getBoundingClientRect()
    if (selectedBounds.bottom > listBounds.bottom) {
      list.scrollTop = selected.offsetTop
    } else if (selectedBounds.top < listBounds.top) {
      list.scrollTop = selected.offsetTop
    } else if (selectedBounds.bottom > listBounds.top + list.clientHeight / 2) {
      list.scrollTop += selected.offsetHeight
    }
  }, [activeTextSuggestionIndex, textFilterSuggestions.length, textSuggestionsOpen])

  const activeFilters = filters.filter(isFilterActive)
  const activeFilterGroups = filterGroups.flatMap((group) => {
    const startIndex = activeFilters.findIndex((filter) => filter.id === group.startFilterId)
    const endIndex = activeFilters.findIndex((filter) => filter.id === group.endFilterId)
    return startIndex >= 0 && endIndex > startIndex ? [{ ...group, startIndex, endIndex }] : []
  })
  const selectedGroupStart =
    activeFilters.find((filter) => filter.id === groupStartFilterId) ?? activeFilters[0]
  const selectedGroupEnd =
    activeFilters.find((filter) => filter.id === groupEndFilterId) ?? activeFilters[1]
  const selectedGroupStartIndex = selectedGroupStart
    ? activeFilters.findIndex((filter) => filter.id === selectedGroupStart.id)
    : -1
  const selectedGroupEndIndex = selectedGroupEnd
    ? activeFilters.findIndex((filter) => filter.id === selectedGroupEnd.id)
    : -1
  const groupWouldCrossExisting = (
    startIndex: number,
    endIndex: number,
    ignoredGroupId?: string,
    groupsToCheck: ComparatorFilterGroup[] = filterGroups
  ): boolean =>
    groupsToCheck.some((group) => {
      if (group.id === ignoredGroupId) return false
      const currentStart = activeFilters.findIndex((filter) => filter.id === group.startFilterId)
      const currentEnd = activeFilters.findIndex((filter) => filter.id === group.endFilterId)
      if (currentStart < 0 || currentEnd <= currentStart) return false
      if (startIndex === currentStart && endIndex === currentEnd) return true
      return (
        (currentStart < startIndex && startIndex <= currentEnd && currentEnd < endIndex) ||
        (startIndex < currentStart && currentStart <= endIndex && endIndex < currentEnd)
      )
    })
  const canAddFilterGroup =
    activeFilters.length > 1 &&
    selectedGroupStartIndex >= 0 &&
    selectedGroupEndIndex > selectedGroupStartIndex &&
    !groupWouldCrossExisting(selectedGroupStartIndex, selectedGroupEndIndex)
  const activeRelationKeys = new Set(
    activeFilters.slice(0, -1).flatMap((filter, index) => {
      const nextFilter = activeFilters[index + 1]
      return nextFilter ? [`${filter.id}::${nextFilter.id}`] : []
    })
  )
  const hasAdvancedFilterRules =
    activeFilterGroups.length > 0 ||
    [...activeRelationKeys].some((key) => filterRelationOverrides[key] !== undefined)

  const getFilterRelationRegions = (
    leftFilter: ComparatorFilter,
    rightFilter: ComparatorFilter
  ): ComparatorFilterRegion[] =>
    filterRelationOverrides[`${leftFilter.id}::${rightFilter.id}`] ??
    simpleFilterRegions[simpleFilterLogic]

  const describeFilter = (filter: ComparatorFilter, index: number): string => {
    const target = filterTargets.find((candidate) => candidate.id === filter.targetId)
    if (!target) return `${t('Filtre')} ${index + 1}`
    const negationPrefix = filter.negated ? `${t('non')} ` : ''
    if (target.kind === 'number') {
      const operator =
        numericOperators.find((item) => item.id === filter.operator)?.label ?? filter.operator
      const first = Number(filter.value)
      const second = Number(filter.upperValue)
      const format = (value: number): string =>
        new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(value)
      const values =
        filter.operator === 'between' ? `${format(first)}–${format(second)}` : format(first)
      return `${negationPrefix}${t(target.label)} ${t(operator)} ${values}${target.unit ? ` ${t(target.unit)}` : ''}`
    }
    if (target.kind === 'text') {
      const operator = filter.textOperator === 'equals' ? '=' : t('contient')
      return `${negationPrefix}${t(target.label)} ${operator} « ${filter.textValue.trim()} »`
    }
    const colors = filter.flagColors.map((color) =>
      color.kind === 'named'
        ? t(flagNamedColorOptions.find((item) => item.id === color.id)?.label ?? color.id)
        : color.color.toUpperCase()
    )
    const parts = [
      colors.length ? colors.join(' + ') : null,
      filter.bandCount ? `${filter.bandCount} ${t('bandes')}` : null,
      filter.bandDirections.length
        ? filter.bandDirections
            .map((direction) =>
              t(
                direction === 'horizontal'
                  ? 'horizontales'
                  : direction === 'vertical'
                    ? 'verticales'
                    : 'obliques'
              )
            )
            .join(', ')
        : null,
      filter.polygon ? t('forme dessinée') : null,
      filter.ratioRange ? t('proportions sélectionnées') : null
    ].filter((part): part is string => Boolean(part))
    return `${negationPrefix}${t('Drapeau')} : ${parts.join(' · ') || t('critères de drapeau')}`
  }

  const describeRelation = (left: ComparatorFilter, right: ComparatorFilter): string => {
    const regions = getFilterRelationRegions(left, right)
    const operation = comparatorFilterOperations.find(
      (item) =>
        item.regions.length === regions.length &&
        item.regions.every((region) => regions.includes(region))
    )
    if (operation) return t(operation.label)
    return `${t('relation personnalisée')} (${regions.map((region) => t(comparatorFilterRegions.find((item) => item.id === region)?.label ?? region)).join(', ') || t('aucune zone')})`
  }

  const filterExpressionSummary = activeFilters
    .map((filter, index) => {
      const openingGroups = activeFilterGroups.filter((group) => group.startIndex === index)
      const closingGroups = activeFilterGroups.filter((group) => group.endIndex === index)
      const nextFilter = activeFilters[index + 1]
      return `${'('.repeat(openingGroups.length)}F${index + 1} · ${describeFilter(filter, index)}${')'.repeat(closingGroups.length)}${nextFilter ? `  ${describeRelation(filter, nextFilter)}  ` : ''}`
    })
    .join('')

  const evaluateAdvancedFilterExpression = (country: CompareCountry): boolean => {
    const tokens: ComparatorFilterExpressionToken[] = []
    activeFilters.forEach((filter, index) => {
      activeFilterGroups
        .filter((group) => group.startIndex === index)
        .sort((first, second) => second.endIndex - first.endIndex)
        .forEach(() => tokens.push({ kind: 'open' }))
      tokens.push({ kind: 'value', value: matchesFilter(country, filter) })
      activeFilterGroups
        .filter((group) => group.endIndex === index)
        .sort((first, second) => second.startIndex - first.startIndex)
        .forEach(() => tokens.push({ kind: 'close' }))
      const nextFilter = activeFilters[index + 1]
      if (nextFilter)
        tokens.push({ kind: 'operator', regions: getFilterRelationRegions(filter, nextFilter) })
    })

    let cursor = 0
    const evaluatePrimary = (): boolean => {
      const token = tokens[cursor++]
      if (!token) return false
      if (token.kind === 'open') {
        const value = evaluateExpression()
        if (tokens[cursor]?.kind === 'close') cursor += 1
        return value
      }
      return token.kind === 'value' ? token.value : false
    }
    const evaluateExpression = (): boolean => {
      let value = evaluatePrimary()
      while (tokens[cursor]?.kind === 'operator') {
        const operation = tokens[cursor]
        if (!operation || operation.kind !== 'operator') break
        cursor += 1
        const nextValue = evaluatePrimary()
        const region: ComparatorFilterRegion = value
          ? nextValue
            ? 'both'
            : 'aOnly'
          : nextValue
            ? 'bOnly'
            : 'neither'
        value = operation.regions.includes(region)
      }
      return value
    }
    return evaluateExpression()
  }
  const filteredCountries = activeFilters.length
    ? countries.filter((country) => {
        if (activeFilters.length === 1) return matchesFilter(country, activeFilters[0])
        return evaluateAdvancedFilterExpression(country)
      })
    : textQueryConstant === true
      ? countries
      : []
  const filteredAlpha2 = filteredCountries
    .map((country) => country.alpha2)
    .filter(
      (alpha2) => !excludedFilteredAlpha2.includes(alpha2) && !selectedAlpha2.includes(alpha2)
    )
  const comparatorAlpha2 = [...new Set([...selectedAlpha2, ...filteredAlpha2])]
  const selectedCountries = comparatorAlpha2
    .map((alpha2) => countries.find((country) => country.alpha2 === alpha2))
    .filter((country): country is CompareCountry => country !== undefined)
  const getComparatorSortCategories = (
    country: CompareCountry,
    field: CompareFieldId
  ): string[] => {
    const details = country.details
    if (field === 'territories') return details.territories.map((territory) => territory.name)
    if (field === 'officialLanguages' || field === 'regionalLanguages') {
      const languages =
        field === 'officialLanguages'
          ? (details.culture?.officialLanguages ?? [])
          : (details.culture?.regionalLanguages ?? [])
      return languages.map((item) =>
        item.canonicalCode === 'tzm'
          ? t('Tamazight (Amazigh)')
          : getLanguageName(item.canonicalCode, item.name)
      )
    }
    if (field === 'currencies')
      return (details.culture?.currencies ?? []).map((currency) =>
        getCurrencyName(currency.code, currency.name)
      )
    if (field === 'webDomains') return details.culture?.webDomains ?? []
    if (field === 'writingSystems')
      return (details.culture?.writingSystems ?? []).map((system) =>
        getScriptName(system.scriptCode)
      )
    if (field === 'resources') return details.resources.map((industry) => t(industry.label))
    if (field === 'cities') return details.cities.slice(0, 5).map((city) => city.name)
    if (field === 'mountains')
      return details.mountains
        .filter(
          (mountain) =>
            mountain.name.toLocaleLowerCase() !==
            localizedProfileText(details.profileFacts?.highestPoint?.name).toLocaleLowerCase()
        )
        .slice(0, 5)
        .map((mountain) => mountain.name)
    if (field === 'rivers')
      return (details.profileFacts?.rivers ?? []).map((river) => localizedProfileText(river))
    if (field === 'funFacts')
      return (details.profileFacts?.funFacts ?? []).map((fact) => localizedProfileText(fact))
    if (field === 'sources')
      return getTextFilterValues(country, field).filter(
        (value) => value.trim() && value !== 'ND' && !/^https?:\/\//i.test(value)
      )
    return []
  }
  const sortCategoryOptions = selectedFields
    .filter((field) => multiCategorySortFields.has(field))
    .map((field) => ({
      field,
      categories: [
        ...new Set(
          selectedCountries.flatMap((country) => getComparatorSortCategories(country, field))
        )
      ].sort((first, second) => first.localeCompare(second, locale, { sensitivity: 'base' }))
    }))
  const parsedSortChoice = parseComparatorSortChoice(sortChoice)
  const effectiveSortChoice =
    parsedSortChoice.field === 'name' || selectedFields.includes(parsedSortChoice.field)
      ? parsedSortChoice
      : { field: 'name' as const, direction: 'asc' as const }
  const categorySortField =
    effectiveSortChoice.field !== 'name' &&
    effectiveSortChoice.direction === 'categories' &&
    multiCategorySortFields.has(effectiveSortChoice.field)
      ? effectiveSortChoice.field
      : null
  const activeCategoryOptions = categorySortField
    ? (sortCategoryOptions.find((option) => option.field === categorySortField)?.categories ?? [])
    : []
  const activeCategoryOrder = (
    categorySortField ? (categoryOrderByField[categorySortField] ?? []) : []
  ).filter((category) => activeCategoryOptions.includes(category))
  const updateCategoryOrder = (field: CompareFieldId, nextOrder: string[]): void => {
    setCategoryOrderByField((current) => ({ ...current, [field]: nextOrder }))
  }
  const getComparatorSortValue = (country: CompareCountry): ComparatorSortValue => {
    const field = effectiveSortChoice.field
    if (field === 'name') return country.name
    if (field === 'population') return country.details.population
    if (field === 'area') return country.details.metrics?.areaKm2 ?? null
    if (field === 'perimeter') return country.details.metrics?.perimeterKm ?? null
    if (field === 'northSouth') return country.details.metrics?.northSouthKm ?? null
    if (field === 'eastWest') return country.details.metrics?.eastWestKm ?? null
    if (field === 'salary') {
      const earnings = country.details.medianMonthlyEarnings
      return earnings?.euroPerUnit == null ? null : earnings.amount * earnings.euroPerUnit
    }
    if (field === 'highestPoint' || field === 'lowestPoint')
      return field === 'highestPoint'
        ? (country.details.profileFacts?.highestPoint?.elevationMeters ?? null)
        : (country.details.profileFacts?.lowestPoint?.elevationMeters ?? null)
    if (field === 'flag') return country.name
    return (
      getTextFilterValues(country, field).find((value) => value.trim() && value !== 'ND') ?? null
    )
  }
  const sortedSelectedCountries = categorySortField
    ? sortComparatorCountriesByCategoryPriority(
        selectedCountries,
        (country) => getComparatorSortCategories(country, categorySortField),
        categoryOrderByField[categorySortField] ?? [],
        locale
      )
    : sortComparatorCountries(
        selectedCountries,
        getComparatorSortValue,
        effectiveSortChoice.direction === 'desc' ? 'desc' : 'asc',
        locale
      )
  const suggestions = searchQuery
    ? countries
        .filter(
          (country) =>
            !comparatorAlpha2.includes(country.alpha2) &&
            normalizeSearch(country.name).includes(searchQuery)
        )
        .sort((first, second) => {
          const firstName = normalizeSearch(first.name)
          const secondName = normalizeSearch(second.name)
          const firstRank =
            firstName === searchQuery ? 0 : firstName.startsWith(searchQuery) ? 1 : 2
          const secondRank =
            secondName === searchQuery ? 0 : secondName.startsWith(searchQuery) ? 1 : 2
          return firstRank - secondRank || first.name.localeCompare(second.name, language)
        })
        .slice(0, 8)
    : []
  const highlightedSuggestion =
    suggestions.length > 0
      ? suggestions[Math.min(activeSuggestionIndex, suggestions.length - 1)]
      : undefined

  useKeyboardShortcut(
    'comparator.addSuggestion',
    () => {
      if (highlightedSuggestion) togglePendingCountry(highlightedSuggestion.alpha2)
    },
    suggestions.length > 0
  )
  useKeyboardShortcut('navigation.focusSearch', () => {
    const searchInput = document.getElementById('country-comparator-search')
    if (searchInput?.getClientRects().length) searchInput.focus()
  })

  const updateFilter = (
    id: string,
    updater: (filter: ComparatorFilter) => ComparatorFilter
  ): void => {
    setFilters((current) => current.map((filter) => (filter.id === id ? updater(filter) : filter)))
    setExcludedFilteredAlpha2([])
  }

  const addFilter = (): void => {
    setTextQueryConstant(null)
    const id = `comparator-filter-${nextFilterId.current++}`
    setFilters((current) => [...current, createComparatorFilter(id)])
  }

  const removeFilter = (id: string): void => {
    setFilters((current) => current.filter((filter) => filter.id !== id))
    setFilterRelationOverrides((current) =>
      Object.fromEntries(Object.entries(current).filter(([key]) => !key.split('::').includes(id)))
    )
    setCustomRelationEditors((current) =>
      Object.fromEntries(Object.entries(current).filter(([key]) => !key.split('::').includes(id)))
    )
    setFilterGroups((current) =>
      current.filter((group) => group.startFilterId !== id && group.endFilterId !== id)
    )
    setExcludedFilteredAlpha2([])
  }

  const addFilterGroup = (): void => {
    if (!canAddFilterGroup || !selectedGroupStart || !selectedGroupEnd) return
    const newGroup = {
      id: `comparator-filter-group-${nextFilterGroupId.current++}`,
      startFilterId: selectedGroupStart.id,
      endFilterId: selectedGroupEnd.id
    }
    const nextGroups = [...filterGroups, newGroup]
    setFilterGroups(nextGroups)
    const groupRanges = activeFilters.flatMap((_, startIndex) =>
      activeFilters.slice(startIndex + 1).map((__, endOffset) => ({
        startIndex,
        endIndex: startIndex + endOffset + 1
      }))
    )
    const nextRange = [
      ...groupRanges.filter((range) => range.startIndex > selectedGroupEndIndex),
      ...groupRanges.filter((range) => range.startIndex <= selectedGroupEndIndex)
    ].find(
      (range) => !groupWouldCrossExisting(range.startIndex, range.endIndex, undefined, nextGroups)
    )
    if (nextRange) {
      const nextStartFilter = activeFilters[nextRange.startIndex]
      const nextEndFilter = activeFilters[nextRange.endIndex]
      if (nextStartFilter && nextEndFilter) {
        setGroupStartFilterId(nextStartFilter.id)
        setGroupEndFilterId(nextEndFilter.id)
      }
    }
    setExcludedFilteredAlpha2([])
  }

  const updateFilterGroupEndpoint = (
    groupId: string,
    endpoint: 'start' | 'end',
    filterId: string
  ): void => {
    const group = activeFilterGroups.find((item) => item.id === groupId)
    if (!group) return
    const startFilterId = endpoint === 'start' ? filterId : group.startFilterId
    const endFilterId = endpoint === 'end' ? filterId : group.endFilterId
    const startIndex = activeFilters.findIndex((filter) => filter.id === startFilterId)
    const endIndex = activeFilters.findIndex((filter) => filter.id === endFilterId)
    if (
      startIndex < 0 ||
      endIndex <= startIndex ||
      groupWouldCrossExisting(startIndex, endIndex, groupId)
    )
      return
    setFilterGroups((current) =>
      current.map((item) => (item.id === groupId ? { ...item, startFilterId, endFilterId } : item))
    )
    setExcludedFilteredAlpha2([])
  }

  const removeComparedCountry = (alpha2: string): void => {
    setSelectedAlpha2((current) => current.filter((code) => code !== alpha2))
    if (filteredCountries.some((country) => country.alpha2 === alpha2)) {
      setExcludedFilteredAlpha2((current) =>
        current.includes(alpha2) ? current : [...current, alpha2]
      )
    }
  }

  const availableFlagRatios = useMemo(
    () =>
      [
        ...new Map(
          countries.flatMap((country) => {
            const ratio = getFlagAspectRatio(country.alpha2)
            return ratio ? [[ratio.ratio, ratio] as const] : []
          })
        ).values()
      ].sort((first, second) => first.ratio - second.ratio),
    [countries]
  )

  const availablePolygonShapes = useMemo(
    () =>
      countries.flatMap((country) => {
        const outline = getFlagOutline(country.alpha2)
        return outline ? [{ name: country.name, vertexCount: outline.length }] : []
      }),
    [countries]
  )
  const maxFlagBandCount = Math.max(
    1,
    ...countries.map((country) => {
      const bands = getFlagBandCounts(country.alpha2)
      return Math.max(bands.horizontal, bands.vertical, bands.oblique)
    })
  )

  const setFilterTarget = (filterId: string, targetId: string): void => {
    setTextQueryConstant(null)
    setFilters((current) =>
      current.map((filter) =>
        filter.id === filterId ? createComparatorFilter(filterId, targetId) : filter
      )
    )
    setExcludedFilteredAlpha2([])
  }

  const applyTextFilterQuery = (query: string): void => {
    setTextFilterQuery(query)
    setActiveTextSuggestionIndex(0)
    setTextFilterError(null)
    setTextFilterNotice(null)
    if (!query.trim()) {
      setTextQueryConstant(null)
      setFilters([])
      setFilterRelationOverrides({})
      setCustomRelationEditors({})
      setFilterGroups([])
      setExcludedFilteredAlpha2([])
      return
    }

    const parsed = parseComparatorTextQuery(query, queryTargets)
    if (!parsed.expression) {
      setTextFilterError(parsed.error ? t(parsed.error) : null)
      return
    }

    const flattened = flattenComparatorQueryExpression(parsed.expression)
    if (flattened.constant !== undefined) {
      setFilters([])
      setSimpleFilterLogic('union')
      setFilterRelationOverrides({})
      setCustomRelationEditors({})
      setFilterGroups([])
      setExcludedFilteredAlpha2([])
      setTextQueryConstant(flattened.constant)
      return
    }
    const unknownFlagColor = flattened.clauses.find((clause) => {
      if (clause.operator !== 'flagColor') return false
      return (
        !flagNamedColorOptions.some(
          (item) => normalizeSearch(t(item.label)) === normalizeSearch(clause.value)
        ) && !/^#[0-9a-f]{6}$/i.test(clause.value)
      )
    })
    if (unknownFlagColor) {
      setTextFilterError(`${t('Couleur de drapeau inconnue :')} ${unknownFlagColor.value}`)
      return
    }
    const unknownFlagShape = flattened.clauses.find(
      (clause) =>
        clause.operator === 'flagShape' &&
        !countries.some(
          (country) => normalizeSearch(country.name) === normalizeSearch(clause.value)
        )
    )
    if (unknownFlagShape) {
      setTextFilterError(`${t('Forme de drapeau inconnue :')} ${unknownFlagShape.value}`)
      return
    }
    const nextFilters = flattened.clauses.map((clause, index) => {
      const target = filterTargets.find((item) => item.id === clause.targetId)
      const filter = createComparatorFilter(`query-filter-${index + 1}`, clause.targetId)
      filter.negated = Boolean(clause.negated)
      if (!target) return filter
      if (clause.operator === 'flagColor') {
        const namedColor = flagNamedColorOptions.find(
          (item) => normalizeSearch(t(item.label)) === normalizeSearch(clause.value)
        )
        if (namedColor) {
          filter.flagColors = [{ kind: 'named', id: namedColor.id as FlagNamedColorFilterId }]
        } else if (/^#[0-9a-f]{6}$/i.test(clause.value)) {
          filter.flagColors = [{ kind: 'wheel', color: clause.value }]
        }
      } else if (clause.operator === 'flagShape') {
        const country = countries.find(
          (item) => normalizeSearch(item.name) === normalizeSearch(clause.value)
        )
        const alpha2 = country?.details.flagAlpha2 ?? country?.alpha2
        const points = alpha2 ? getFlagOutline(alpha2) : null
        if (alpha2 && points)
          filter.polygon = { points, ratio: getFlagAspectRatio(alpha2)?.ratio ?? 1 }
      } else if (clause.operator === 'flagBand') {
        filter.bandCount = Number(clause.value)
        filter.bandDirections = clause.bandDirection ? [clause.bandDirection] : []
      } else if (clause.operator === 'flagRatio') {
        filter.ratioRange = {
          minimum: Number(clause.value),
          maximum: Number(clause.upperValue)
        }
      } else if (target.kind === 'number') {
        filter.operator = clause.operator as NumericOperator
        filter.value = clause.value
        filter.upperValue = clause.upperValue ?? ''
      } else {
        filter.textOperator = clause.operator === 'contains' ? 'contains' : 'equals'
        filter.textValue = clause.value
      }
      return filter
    })

    const nextOverrides = Object.fromEntries(
      flattened.relations.flatMap((relation, index) => {
        const left = nextFilters[index]
        const right = nextFilters[index + 1]
        if (!left || !right) return []
        return [
          [`${left.id}::${right.id}`, relation === 'and' ? ['both'] : ['both', 'aOnly', 'bOnly']]
        ]
      })
    ) as Record<string, ComparatorFilterRegion[]>
    const nextGroups = flattened.groups.flatMap((group, index) => {
      const start = nextFilters[group.startIndex]
      const end = nextFilters[group.endIndex]
      return start && end
        ? [{ id: `query-group-${index + 1}`, startFilterId: start.id, endFilterId: end.id }]
        : []
    })
    setFilters(nextFilters)
    setTextQueryConstant(null)
    setSimpleFilterLogic('union')
    setFilterRelationOverrides(nextOverrides)
    setCustomRelationEditors({})
    setFilterGroups(nextGroups)
    setExcludedFilteredAlpha2([])
  }

  const serializeCurrentFilters = (): string | null => {
    if (activeFilters.length === 0)
      return textQueryConstant === null ? '' : textQueryConstant ? 'tous les pays' : 'aucun pays'
    const targetLabel = (id: string): string =>
      queryTargets.find((target) => target.id === id)?.label.toLocaleLowerCase() ?? id
    const serializedFilters = activeFilters.map((filter) => {
      const target = filterTargets.find((item) => item.id === filter.targetId)
      if (!target) return null
      if (target.kind === 'number') {
        if (filter.operator === 'between')
          return `${targetLabel(filter.targetId)} entre ${filter.value} et ${filter.upperValue}`
        const operator = { lt: '<', gt: '>', eq: '=', lte: '<=', gte: '>=' }[filter.operator]
        return operator ? `${targetLabel(filter.targetId)} ${operator} ${filter.value}` : null
      }
      if (target.kind === 'text') {
        const operator = filter.textOperator === 'contains' ? 'contient' : 'est'
        return `${targetLabel(filter.targetId)} ${operator} ${serializeComparatorQueryValue(filter.textValue.trim())}`
      }

      const flagClauses: string[] = []
      const flagLabel = targetLabel('flag')
      const flagColorOperator = language === 'fr' ? 'couleur' : 'color'
      if (filter.polygon) {
        const matchingOutline = countries.find((country) =>
          flagOutlineMatches(
            country.details.flagAlpha2 ?? country.alpha2,
            filter.polygon as FlagPolygonDrawing
          )
        )
        if (!matchingOutline) return null
        flagClauses.push(
          `${flagLabel} forme ${serializeComparatorQueryValue(matchingOutline.name)}`
        )
      }
      for (const color of filter.flagColors) {
        const label =
          color.kind === 'named'
            ? t(flagNamedColorOptions.find((item) => item.id === color.id)?.label ?? color.id)
            : color.color
        flagClauses.push(
          `${flagLabel} ${flagColorOperator} ${serializeComparatorQueryValue(label)}`
        )
      }
      if (filter.bandCount > 0 || filter.bandDirections.length > 0) {
        if (filter.bandDirections.length === 0) {
          flagClauses.push(`${flagLabel} ${t('bandes')} ${filter.bandCount}`)
        } else {
          for (const direction of filter.bandDirections) {
            const localizedDirection = t(
              direction === 'horizontal'
                ? 'horizontales'
                : direction === 'vertical'
                  ? 'verticales'
                  : 'obliques'
            )
            flagClauses.push(
              `${flagLabel} ${t('bandes')} ${localizedDirection} ${filter.bandCount}`
            )
          }
        }
      }
      if (filter.ratioRange)
        flagClauses.push(
          `${flagLabel} proportions entre ${filter.ratioRange.minimum} et ${filter.ratioRange.maximum}`
        )
      return flagClauses.length ? flagClauses.join(' et ') : null
    })
    if (serializedFilters.some((value) => value === null)) return null
    const serializedFilterExpressions = serializedFilters.map((expression, index) =>
      activeFilters[index]?.negated ? `non (${expression ?? ''})` : expression
    )

    const relationLabels = activeFilters.slice(0, -1).map((filter, index) => {
      const next = activeFilters[index + 1]
      if (!next) return null
      const regions = getFilterRelationRegions(filter, next)
      if (regions.length === 1 && regions[0] === 'both') return 'et'
      if (
        regions.length === 3 &&
        regions.includes('both') &&
        regions.includes('aOnly') &&
        regions.includes('bOnly')
      )
        return 'ou'
      return null
    })
    if (relationLabels.some((value) => value === null)) {
      type SerializationEvent =
        | { kind: 'open' | 'close' }
        | { kind: 'condition'; value: string }
        | { kind: 'relation'; regions: ComparatorFilterRegion[] }
      const events: SerializationEvent[] = []
      activeFilters.forEach((filter, index) => {
        activeFilterGroups
          .filter((group) => group.startIndex === index)
          .sort((first, second) => second.endIndex - first.endIndex)
          .forEach(() => events.push({ kind: 'open' }))
        events.push({ kind: 'condition', value: serializedFilterExpressions[index] ?? '' })
        activeFilterGroups
          .filter((group) => group.endIndex === index)
          .sort((first, second) => second.startIndex - first.startIndex)
          .forEach(() => events.push({ kind: 'close' }))
        const next = activeFilters[index + 1]
        if (next)
          events.push({
            kind: 'relation',
            regions: getFilterRelationRegions(filter, next)
          })
      })

      let eventIndex = 0
      const parsePrimary = (): string | null => {
        if (events[eventIndex]?.kind === 'open') {
          eventIndex += 1
          const expression = parseExpression()
          if (!expression || events[eventIndex]?.kind !== 'close') return null
          eventIndex += 1
          return `(${expression})`
        }
        const event = events[eventIndex++]
        return event?.kind === 'condition' ? event.value : null
      }
      const parseExpression = (): string | null => {
        let expression = parsePrimary()
        while (expression && events[eventIndex]?.kind === 'relation') {
          const relation = events[eventIndex++]
          const right = parsePrimary()
          if (!relation || relation.kind !== 'relation' || !right) return null
          expression = serializeComparatorTruthRelation(expression, right, relation.regions)
          if (!expression || expression.length > 20_000) return null
        }
        return expression
      }
      const expression = parseExpression()
      return expression && eventIndex === events.length ? expression : null
    }

    return activeFilters
      .map((_, index) => {
        const openings = activeFilterGroups.filter((group) => group.startIndex === index).length
        const closings = activeFilterGroups.filter((group) => group.endIndex === index).length
        const clause = serializedFilterExpressions[index] ?? ''
        return `${'('.repeat(openings)}${clause}${')'.repeat(closings)}${relationLabels[index] ? ` ${relationLabels[index]} ` : ''}`
      })
      .join('')
      .trim()
  }

  const changeFilterEditorMode = (nextMode: FilterEditorMode): void => {
    if (nextMode === filterEditorMode) return
    if (nextMode === 'texte') {
      const serialized = serializeCurrentFilters()
      setTextFilterQuery(serialized ?? '')
      setTextFilterError(null)
      setTextFilterNotice(
        serialized === null
          ? t(
              'Une forme dessinée non reconnue ou une combinaison trop complexe ne peut pas être convertie automatiquement. Modifier la requête remplacera les critères actifs.'
            )
          : null
      )
    } else {
      setTextFilterError(null)
      setTextFilterNotice(null)
      setTextSuggestionsOpen(false)
    }
    setFilterEditorMode(nextMode)
  }

  const renderList = (
    items: Array<{ key: string; content: React.ReactNode }>
  ): React.JSX.Element =>
    items.length ? (
      <ul className="country-comparator-value-list">
        {items.map((item) => (
          <li key={item.key}>{item.content}</li>
        ))}
      </ul>
    ) : (
      <span>ND</span>
    )

  const getNumericValue = (country: CompareCountry, field: CompareFieldId): number | null => {
    if (field === 'population') return country.details.population
    if (!country.details.metrics) return null
    if (field === 'area') return country.details.metrics.areaKm2
    if (field === 'perimeter') return country.details.metrics.perimeterKm
    if (field === 'northSouth') return country.details.metrics.northSouthKm
    if (field === 'eastWest') return country.details.metrics.eastWestKm
    return null
  }

  const formatNumericValue = (country: CompareCountry, field: CompareFieldId): string => {
    const value = getNumericValue(country, field)
    if (value === null) return 'ND'
    if (field === 'area') return `${formatNumber(value)} km²`
    if (field === 'population') {
      return `${formatNumber(value)}${country.details.populationYear ? ` · ${country.details.populationYear}` : ''}`
    }
    return `${formatNumber(value)} km`
  }

  const renderFieldValue = (country: CompareCountry, field: CompareFieldId): React.JSX.Element => {
    const details = country.details
    if (field === 'flag') {
      return details.flagAlpha2 ? (
        <div className="country-comparator-flag-value">
          <img
            src={getFlagImageSource(details.flagAlpha2)}
            alt={`${t('Drapeau de')} ${details.flagName}`}
          />
        </div>
      ) : (
        <span>ND</span>
      )
    }
    if (field === 'capital') return <span>{details.capital ?? 'ND'}</span>
    if (field === 'continent') return <span>{details.continent ? t(details.continent) : 'ND'}</span>
    if (field === 'territories') {
      return renderList(
        details.territories.map((territory) => ({ key: territory.id, content: territory.name }))
      )
    }
    if (field === 'officialLanguages' || field === 'regionalLanguages') {
      const languages =
        field === 'officialLanguages'
          ? (details.culture?.officialLanguages ?? [])
          : (details.culture?.regionalLanguages ?? [])
      return renderList(
        languages.map((item) => ({
          key: `${item.code}-${item.status}`,
          content:
            item.canonicalCode === 'tzm'
              ? t('Tamazight (Amazigh)')
              : getLanguageName(item.canonicalCode, item.name)
        }))
      )
    }
    if (field === 'currencies') {
      return renderList(
        (details.culture?.currencies ?? []).map((currency) => ({
          key: currency.code,
          content: (
            <>
              {getCurrencyName(currency.code, currency.name)} ({currency.code})
              {currency.symbol ? ` · ${currency.symbol}` : ''}
              <br />
              {currency.euroPerUnit === null || currency.euroPerUnit === undefined
                ? `${t('Conversion en euros')} : ND`
                : `1 ${currency.code} = ${formatEuroPerUnit(currency.euroPerUnit)}`}
              {currency.exchangeRateDate
                ? ` · ${t('Cours au')} ${formatDate(currency.exchangeRateDate)}`
                : ''}
              <br />
              <a href={explorationEconomicSources.currencyRates} target="_blank" rel="noreferrer">
                {t('Source des taux')} · {formatDate(explorationEconomicSources.snapshotDate)}
              </a>
            </>
          )
        }))
      )
    }
    if (field === 'salary') {
      const earnings = details.medianMonthlyEarnings
      return earnings ? (
        <span>
          {formatNumber(earnings.amount)} {earnings.currencyCode} / {t('mois')}
          {earnings.euroPerUnit !== null && (
            <>
              <br />≈ {formatMoney(earnings.amount * earnings.euroPerUnit, 'EUR')} / {t('mois')}
            </>
          )}
          <br />
          {t('Dernière donnée disponible')} · {earnings.year}
          {earnings.status === 'B' ? ` · ${t('Rupture de série')}` : ''}
          {earnings.definition ? ` · ${t(earnings.definition)}` : ''}
          {earnings.exchangeRateDate
            ? ` · ${t('Cours au')} ${formatDate(earnings.exchangeRateDate)}`
            : ''}
          {earnings.sourceName ? (
            <>
              {' '}
              ·{' '}
              <a
                href={earnings.sourceUrl ?? explorationEconomicSources.medianEarnings}
                target="_blank"
                rel="noreferrer"
              >
                {earnings.sourceName}
              </a>
            </>
          ) : null}
        </span>
      ) : (
        <span>ND</span>
      )
    }
    if (field === 'webDomains') {
      return renderList(
        (details.culture?.webDomains ?? []).map((domain, index) => ({
          key: `${domain}-${index}`,
          content: <bdi dir="ltr">{domain}</bdi>
        }))
      )
    }
    if (field === 'writingSystems') {
      return renderList(
        (details.culture?.writingSystems ?? []).map((system) => ({
          key: system.scriptCode,
          content: (
            <>
              <strong>{getScriptName(system.scriptCode)}</strong>
              <br />
              {t('Caractères')}: <bdi dir="auto">{system.characters || 'ND'}</bdi>
              <br />
              {t('Phrase exemple')}
              {system.exampleLanguageCode
                ? ` · ${getLanguageName(system.exampleLanguageCode, system.exampleLanguageCode)}`
                : ''}
              : <bdi dir="auto">{system.example || 'ND'}</bdi>
            </>
          )
        }))
      )
    }
    if (field === 'resources') {
      return details.resources.length ? (
        <ul className="country-comparator-resource-list">
          {details.resources.map((industry: ResourceIndustryFact) => {
            const research = industry.research
            const context = industry.industrialContext
            const lines = [
              research?.worldRank
                ? `${t('Classement mondial vérifié')} : #${research.worldRank.position}${research.worldRank.total ? ` / ${research.worldRank.total}` : ''} · ${localizedResourceText(research.worldRank.metric)} · ${research.worldRank.year}${research.worldRank.share ? ` · ${localizedResourceText(research.worldRank.share)}` : ''}`
                : `${t('Classement mondial vérifié')} : ND`,
              `${t('Poids dans le territoire')} : ${research?.importance ? localizedResourceText(research.importance) : 'ND'}`,
              `${t('Production et savoir-faire')} : ${research?.production ? localizedResourceText(research.production) : 'ND'}`,
              `${t('Travail et conditions')} : ${research?.work ? localizedResourceText(research.work) : 'ND'}`
            ]
            if (context?.manufacturingRank) {
              lines.push(
                `${t('Compétitivité manufacturière')} : #${context.manufacturingRank.position} / ${context.manufacturingRank.total} · ${context.manufacturingRank.year}`
              )
            }
            context?.indicators?.forEach((indicator) => {
              lines.push(
                `${localizedResourceText(indicator.label)} : ${typeof indicator.value === 'string' ? indicator.value : localizedResourceText(indicator.value)} · ${indicator.year}`
              )
            })
            if (industry.sourceDetails)
              lines.push(
                `${t('Activités détaillées mentionnées dans la source (termes originaux)')} : ${industry.sourceDetails}`
              )
            return (
              <li key={industry.id}>
                <span aria-hidden="true">{industry.icon}</span>
                <span>
                  <strong>{t(industry.label)}</strong>
                  <br />
                  {lines.map((line, index) => (
                    <span className="country-comparator-resource-detail" key={index}>
                      {line}
                    </span>
                  ))}
                </span>
              </li>
            )
          })}
        </ul>
      ) : (
        <span>ND</span>
      )
    }
    if (field === 'terrain') {
      const terrain = details.profileFacts?.terrain
      const character = details.profileFacts?.terrainCharacter
      return terrain || character ? (
        <span>
          {character ? (
            <>
              <strong>{localizedProfileText(character)}</strong>
              <br />
            </>
          ) : null}
          {localizedProfileText(terrain)}
        </span>
      ) : (
        <span>ND</span>
      )
    }
    if (field === 'cities') {
      return renderList(
        details.cities.slice(0, 5).map((city) => ({
          key: city.name,
          content: (
            <>
              {city.name}
              {city.population > 0 ? ` · ${formatNumber(city.population)}` : ''}
            </>
          )
        }))
      )
    }
    if (field === 'highestPoint') {
      const point = details.profileFacts?.highestPoint
      return point ? (
        <span>
          {localizedProfileText(point.name)}
          {point.elevationMeters !== null ? ` · ${formatNumber(point.elevationMeters)} m` : ''}
        </span>
      ) : (
        <span>ND</span>
      )
    }
    if (field === 'mountains') {
      const highestName = localizedProfileText(
        details.profileFacts?.highestPoint?.name
      ).toLocaleLowerCase()
      return renderList(
        details.mountains
          .filter((mountain) => mountain.name.toLocaleLowerCase() !== highestName)
          .slice(0, 5)
          .map((mountain) => ({
            key: mountain.name,
            content: (
              <>
                {mountain.name}
                {mountain.elevationMeters !== null
                  ? ` · ${formatNumber(mountain.elevationMeters)} m`
                  : ''}
              </>
            )
          }))
      )
    }
    if (field === 'lowestPoint') {
      const point = details.profileFacts?.lowestPoint
      return point ? (
        <span>
          {localizedProfileText(point.name)}
          {point.elevationMeters !== null ? ` · ${formatNumber(point.elevationMeters)} m` : ''}
        </span>
      ) : (
        <span>ND</span>
      )
    }
    if (field === 'rivers') {
      return renderList(
        (details.profileFacts?.rivers ?? []).map((river, index) => ({
          key: `${river.en}-${index}`,
          content: localizedProfileText(river)
        }))
      )
    }
    if (field === 'government') {
      const facts = details.profileFacts
      const government = facts?.governmentType
      const regime = facts?.politicalRegime
      if (!government && !regime) return <span>ND</span>
      return (
        <span>
          {government
            ? localizedProfileText(government)
            : language === 'fr'
              ? regime?.label
              : regime?.sourceLabel}
          {government && facts?.governmentTypeYear
            ? ` · ${t('description gouvernementale')} ${facts.governmentTypeYear}`
            : ''}
          {regime
            ? ` · ${t('classification V-Dem')} ${regime.year} : ${language === 'fr' ? regime.label : regime.sourceLabel}`
            : ''}
        </span>
      )
    }
    if (field === 'music') {
      const music = details.profileFacts?.music
      if (!music) return <span>ND</span>
      const genre = language === 'fr' ? music.genreFr : music.genre
      const secondGenre = language === 'fr' ? music.secondGenreFr : music.secondGenre
      const date = music.snapshotDate ? formatDate(music.snapshotDate) : String(music.year)
      return (
        <span>
          {genre} · {t('rang')} {music.rank}
          {music.measure === 'streaming-chart'
            ? ` · ${music.sharePercent ?? 'ND'} % · ${date}`
            : music.measure === 'apple-chart'
              ? ` · Apple Music Top 100${music.sharePercent !== null ? ` · ${music.sharePercent} %` : ''} · ${date}`
              : ` · ${music.year}${music.sharePercent !== null ? ` · ${music.sharePercent} % ${t('des répondants')}` : ''}`}
          {secondGenre
            ? `; ${t('rang')} ${music.secondRank} : ${secondGenre}${music.secondSharePercent !== null ? ` · ${music.secondSharePercent} %` : ''}`
            : ''}
          {music.sourceNote ? (
            <>
              <br />
              {localizedProfileText(music.sourceNote)}
            </>
          ) : null}
        </span>
      )
    }
    if (field === 'funFacts') {
      return renderList(
        (details.profileFacts?.funFacts ?? []).map((fact, index) => ({
          key: String(index),
          content: localizedProfileText(fact)
        }))
      )
    }
    if (field === 'historicalFact') {
      return <span>{localizedProfileText(details.profileFacts?.historicalFact)}</span>
    }
    if (field === 'sources') {
      const sourceRows = new Map<string, string>()
      if (details.population !== null && !details.populationSourceUrl)
        sourceRows.set(
          `population-${details.populationSource}`,
          `${t(details.populationSource)}${details.populationYear ? ` · ${details.populationYear}` : ''}`
        )
      if (details.metricsSource)
        sourceRows.set(`metrics-${details.metricsSource}`, t(details.metricsSource))
      if (details.populationSourceUrl)
        sourceRows.set(details.populationSourceUrl, t(details.populationSource))
      if (details.populationSecondarySourceUrl)
        sourceRows.set(
          details.populationSecondarySourceUrl,
          t('Source de comparaison de la population')
        )
      if (details.metricsSourceUrl)
        sourceRows.set(details.metricsSourceUrl, t('Source officielle des dimensions'))
      if (details.metricsSecondarySourceUrl)
        sourceRows.set(details.metricsSecondarySourceUrl, t('Source du périmètre'))
      sourceRows.set(
        'nd-explanation',
        t(
          'ND signifie que les sources intégrées ne fournissent pas de donnée exploitable pour ce champ. Les classifications politiques, enquêtes et classements musicaux sont datés.'
        )
      )
      if (details.profileFacts?.sourceUrl)
        sourceRows.set(
          details.profileFacts.sourceUrl,
          `${t('Fiche source du CIA World Factbook')} · ${t('archive mise à jour le 22 janvier 2026')}`
        )
      details.profileFacts?.additionalSources?.forEach((source) =>
        sourceRows.set(source.url, localizedProfileText(source.label))
      )
      if (details.profileFacts?.music?.sourceUrl) {
        sourceRows.set(
          details.profileFacts.music.sourceUrl,
          localizedProfileText(
            details.profileFacts.music.sourceLabel ?? { fr: 'Source musicale', en: 'Music source' }
          )
        )
      }
      details.resources.forEach((industry) => {
        industry.research?.sources.forEach((source) =>
          sourceRows.set(source.url, `${source.name}${source.year ? ` · ${source.year}` : ''}`)
        )
        if (industry.industrialContext?.source) {
          const source = industry.industrialContext.source
          sourceRows.set(source.url, `${source.name}${source.year ? ` · ${source.year}` : ''}`)
        }
      })
      if (details.resources.length && !details.profileFacts?.sourceUrl) {
        sourceRows.set(
          'https://github.com/factbook/factbook.json',
          'CIA World Factbook · archived profile'
        )
      }
      sourceRows.set(
        explorationEconomicSources.currencyRates,
        `${t('Source des taux')} · ${formatDate(explorationEconomicSources.snapshotDate)}`
      )
      sourceRows.set(
        'https://github.com/mledoze/countries',
        `mledoze/countries · ${t('langues officielles, devises et domaines nationaux')} · ODbL-1.0`
      )
      sourceRows.set(
        'https://github.com/unicode-org/cldr',
        `Unicode CLDR · ${t('langues reconnues et systèmes d’écriture')} · Unicode-3.0`
      )
      sourceRows.set(explorationEconomicSources.medianEarnings, t('Base internationale ILOSTAT'))
      if (details.medianMonthlyEarnings) {
        const earnings = details.medianMonthlyEarnings
        const sourceName = earnings.sourceName ?? 'ILOSTAT'
        sourceRows.set(
          `salary-${earnings.sourceUrl ?? sourceName}`,
          `${sourceName} · ${earnings.year}`
        )
      }
      sourceRows.set(
        'https://www.v-dem.net/data/the-v-dem-dataset/',
        `V-Dem · ${t('classification politique 2025')}`
      )
      sourceRows.set(
        'https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/',
        `Natural Earth · ${t('réseau hydrographique')}`
      )
      sourceRows.set(
        'https://datacatalog.worldbank.org/search/dataset/0042032/major-rivers-of-the-world',
        `World Bank · ${t('grands fleuves')}`
      )
      sourceRows.set(
        'https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-geography-regions-elevation-points/',
        `Natural Earth · ${t('sommets et reliefs')}`
      )
      sourceRows.set(
        'https://www.ifpi.org/wp-content/uploads/2022/11/Engaging-with-Music-2022_full-report.pdf',
        `IFPI · ${t('enquête musicale 2022')}`
      )
      sourceRows.set(
        'https://www.ifpi.org/wp-content/uploads/2023/12/IFPI-Engaging-With-Music-2023_full-report.pdf',
        `IFPI · ${t('enquête musicale 2023')}`
      )
      sourceRows.set(
        'https://rss.applemarketingtools.com/api/v2/us/music/most-played/100/songs.json',
        `Apple · ${language === 'fr' ? 'flux officiel des chansons les plus écoutées' : 'official most-played songs feed'}`
      )
      sourceRows.set(
        'https://spotify-top.com/genres',
        `Spotify Top · ${language === 'fr' ? 'répartition des genres' : 'genre breakdown'}`
      )
      sourceRows.set(
        'https://mostpops.com/lists/music-genres/',
        `MostPops · ${language === 'fr' ? 'source secondaire Apple Top 100' : 'secondary Apple Top 100 source'}`
      )
      return renderList([...sourceRows].map(([key, value]) => ({ key, content: value })))
    }

    const value = getNumericValue(country, field)
    const maximum = Math.max(
      0,
      ...selectedCountries.map((item) => getNumericValue(item, field) ?? 0)
    )
    const fill = value !== null && maximum > 0 ? Math.max(5, (value / maximum) * 100) : 0
    return (
      <div className="country-comparator-measure">
        <span>{formatNumericValue(country, field)}</span>
        {field === 'population' && (
          <small>
            {details.populationSourceUrl ? (
              <a href={details.populationSourceUrl} target="_blank" rel="noreferrer">
                {t(details.populationSource)}
              </a>
            ) : (
              t(details.populationSource)
            )}
            {details.populationSecondarySourceUrl && (
              <>
                {' · '}
                <a href={details.populationSecondarySourceUrl} target="_blank" rel="noreferrer">
                  {t('Source de comparaison')}
                </a>
              </>
            )}
          </small>
        )}
        {field !== 'population' && details.metricsScope && (
          <small>
            {t(details.metricsScope)}
            {details.metricsSource && (
              <>
                {' '}
                ·{' '}
                {details.metricsSourceUrl ? (
                  <a href={details.metricsSourceUrl} target="_blank" rel="noreferrer">
                    {details.metricsSource}
                  </a>
                ) : (
                  details.metricsSource
                )}
              </>
            )}
          </small>
        )}
        {value !== null && (
          <div className="country-comparator-bar" aria-hidden="true">
            <span style={{ width: `${fill}%` }} />
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="country-comparator-screen">
      <AppModeSwitcher
        active="comparator"
        onChange={onModeChange}
        pageTitle={t('Comparer des pays')}
        onOpenStatistics={onOpenStatistics}
        collapsible
      />

      <main className="country-comparator-content">
        <section className="country-comparator-setup">
          <div className="country-comparator-section-heading">
            <div>
              <span className="section-label">{t('PAYS À COMPARER')}</span>
              <h2>{t('Sélection des pays')}</h2>
            </div>
            <span className="country-comparator-count">
              {selectedCountries.length} {t('pays sélectionnés')}
            </span>
          </div>

          <div className="country-comparator-search">
            <label htmlFor="country-comparator-search">{t('Ajouter un pays')}</label>
            <input
              id="country-comparator-search"
              type="search"
              value={search}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown' && suggestions.length > 0) {
                  event.preventDefault()
                  setActiveSuggestionIndex((index) => (index + 1) % suggestions.length)
                } else if (event.key === 'ArrowUp' && suggestions.length > 0) {
                  event.preventDefault()
                  setActiveSuggestionIndex(
                    (index) => (index - 1 + suggestions.length) % suggestions.length
                  )
                } else if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey) {
                  if (pendingCompareAlpha2.length > 0) {
                    event.preventDefault()
                    commitPendingCountries()
                  } else if (highlightedSuggestion) {
                    event.preventDefault()
                    addCountry(highlightedSuggestion.alpha2)
                  }
                }
              }}
              placeholder={t('Rechercher un pays…')}
              autoComplete="off"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={suggestions.length > 0}
              aria-controls="country-comparator-suggestions"
              aria-activedescendant={
                highlightedSuggestion
                  ? `country-comparator-suggestion-${highlightedSuggestion.alpha2}`
                  : undefined
              }
              aria-describedby="country-comparator-keyboard-help"
              onChange={(event) => {
                setSearch(event.target.value)
                setActiveSuggestionIndex(0)
              }}
            />
            <p className="country-comparator-keyboard-help" id="country-comparator-keyboard-help">
              {pendingCompareAlpha2.length > 0
                ? t(
                    'Cmd + Entrée ajoute un pays à la sélection temporaire ; Entrée valide la sélection.'
                  )
                : t(
                    'Flèches pour parcourir les pays ; Entrée pour ajouter. Cmd + Entrée permet une sélection multiple.'
                  )}
              {pendingCompareAlpha2.length > 0 &&
                ` · ${pendingCompareAlpha2.length} ${t('pays prêts à ajouter')}`}
            </p>
            {pendingCompareAlpha2.length > 0 && (
              <button
                className="country-comparator-pending-commit"
                type="button"
                onClick={commitPendingCountries}
              >
                ✓ {t('Valider la sélection')} ({pendingCompareAlpha2.length})
              </button>
            )}
            {suggestions.length > 0 && (
              <ul
                id="country-comparator-suggestions"
                className="country-comparator-suggestions"
                role="listbox"
              >
                {suggestions.map((country, index) => {
                  const isPending = pendingCompareAlpha2.includes(country.alpha2)
                  const isActive = index === Math.min(activeSuggestionIndex, suggestions.length - 1)
                  return (
                    <li key={country.alpha2}>
                      <button
                        id={`country-comparator-suggestion-${country.alpha2}`}
                        className={`${isActive ? 'is-active' : ''}${isPending ? ' is-pending' : ''}`}
                        type="button"
                        data-shortcut-action="comparator.addSuggestion"
                        role="option"
                        aria-selected={isPending}
                        onMouseEnter={() => setActiveSuggestionIndex(index)}
                        onClick={() => addCountry(country.alpha2)}
                      >
                        <img src={getFlagImageSource(country.alpha2)} alt="" aria-hidden="true" />
                        <span>{country.name}</span>
                        <span aria-hidden="true">{isPending ? '✓' : '+'}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="country-comparator-filters">
            <div className="country-comparator-filters-heading">
              <div>
                <strong>{t('Filtres de pays')}</strong>
                <small>
                  {t(
                    'Ajoute des critères et combine-les en mode simple ou avancé. Les pays correspondants sont ajoutés au comparateur.'
                  )}
                </small>
              </div>
              <div className="country-comparator-filter-actions">
                <div
                  className="country-comparator-filter-mode"
                  role="group"
                  aria-label={t('Mode de saisie des filtres')}
                >
                  <button
                    type="button"
                    aria-pressed={filterEditorMode === 'bloc'}
                    onClick={() => changeFilterEditorMode('bloc')}
                  >
                    {t('Bloc')}
                  </button>
                  <button
                    type="button"
                    aria-pressed={filterEditorMode === 'texte'}
                    onClick={() => changeFilterEditorMode('texte')}
                  >
                    {t('Texte')}
                  </button>
                </div>
                {filterEditorMode === 'bloc' && (
                  <button type="button" onClick={addFilter}>
                    ＋ {t('Ajouter un filtre')}
                  </button>
                )}
              </div>
            </div>

            {filterEditorMode === 'bloc' ? (
              <>
                {filters.map((filter, filterIndex) => {
                  const target = filterTargets.find((candidate) => candidate.id === filter.targetId)
                  const textOptions =
                    target?.kind === 'text' ? (filterOptionValues.get(target.id) ?? []) : []
                  const hasDraftColor = filter.flagColors.some(
                    (item) =>
                      item.kind === 'wheel' &&
                      item.color.toLowerCase() === filter.colorDraft.toLowerCase()
                  )
                  return (
                    <div className="country-comparator-filter-card" key={filter.id}>
                      <div className="country-comparator-filter-card-heading">
                        <div
                          className="country-comparator-filter-index"
                          aria-label={`${t('Filtre')} ${filterIndex + 1}`}
                        >
                          <span>{t('Filtre')}</span>
                          <strong>{filterIndex + 1}</strong>
                        </div>
                        <label>
                          <span>{t('Caractéristique')}</span>
                          <select
                            value={filter.targetId}
                            onChange={(event) => setFilterTarget(filter.id, event.target.value)}
                          >
                            <option value="">{t('Choisir une caractéristique')}</option>
                            {filterTargets.map((option) => (
                              <option key={option.id} value={option.id}>
                                {t(option.label)}
                                {option.kind === 'flag'
                                  ? ''
                                  : option.kind === 'number'
                                    ? ` · ${t('Valeur numérique')}`
                                    : ` · ${t('Texte')}`}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button
                          type="button"
                          className="country-comparator-filter-remove"
                          aria-label={t('Supprimer ce filtre')}
                          title={t('Supprimer ce filtre')}
                          onClick={() => removeFilter(filter.id)}
                        >
                          ×
                        </button>
                      </div>

                      {target && (
                        <label className="country-comparator-filter-negation">
                          <input
                            type="checkbox"
                            checked={filter.negated}
                            onChange={(event) =>
                              updateFilter(filter.id, (current) => ({
                                ...current,
                                negated: event.target.checked
                              }))
                            }
                          />
                          <span>{t('Inverser ce critère')}</span>
                        </label>
                      )}

                      {target?.kind === 'number' && (
                        <div className="country-comparator-filter-number">
                          <label>
                            <span>{t('Opérateur')}</span>
                            <select
                              value={filter.operator}
                              onChange={(event) =>
                                updateFilter(filter.id, (current) => ({
                                  ...current,
                                  operator: event.target.value as NumericOperator
                                }))
                              }
                            >
                              {numericOperators.map((operator) => (
                                <option key={operator.id} value={operator.id}>
                                  {t(operator.label)}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            <span>
                              {filter.operator === 'between' ? t('Valeur minimale') : t('Valeur')}
                            </span>
                            <div className="country-comparator-filter-number-input">
                              <input
                                type="number"
                                step="any"
                                value={filter.value}
                                onChange={(event) =>
                                  updateFilter(filter.id, (current) => ({
                                    ...current,
                                    value: event.target.value
                                  }))
                                }
                                placeholder="0"
                              />
                              {target.unit && <small>{target.unit}</small>}
                            </div>
                          </label>
                          {filter.operator === 'between' && (
                            <label>
                              <span>{t('Valeur maximale')}</span>
                              <div className="country-comparator-filter-number-input">
                                <input
                                  type="number"
                                  step="any"
                                  value={filter.upperValue}
                                  onChange={(event) =>
                                    updateFilter(filter.id, (current) => ({
                                      ...current,
                                      upperValue: event.target.value
                                    }))
                                  }
                                  placeholder="0"
                                />
                                {target.unit && <small>{target.unit}</small>}
                              </div>
                            </label>
                          )}
                        </div>
                      )}

                      {target?.kind === 'text' && (
                        <div className="country-comparator-filter-text">
                          <label>
                            <span>{t('Correspondance')}</span>
                            <select
                              value={filter.textOperator}
                              onChange={(event) =>
                                updateFilter(filter.id, (current) => ({
                                  ...current,
                                  textOperator: event.target.value as TextOperator
                                }))
                              }
                            >
                              <option value="contains">{t('contient')}</option>
                              <option value="equals">{t('est exactement')}</option>
                            </select>
                          </label>
                          <label>
                            <span>{t('Valeur à rechercher')}</span>
                            <input
                              type="search"
                              list={`country-comparator-filter-options-${filter.id}`}
                              value={filter.textValue}
                              onChange={(event) =>
                                updateFilter(filter.id, (current) => ({
                                  ...current,
                                  textValue: event.target.value
                                }))
                              }
                              placeholder={t('Saisir ou choisir une valeur')}
                              autoComplete="off"
                            />
                            <datalist id={`country-comparator-filter-options-${filter.id}`}>
                              {textOptions.map((option) => (
                                <option key={normalizeSearch(option)} value={option} />
                              ))}
                            </datalist>
                          </label>
                        </div>
                      )}

                      {target?.kind === 'flag' && (
                        <div className="country-comparator-flag-filter">
                          <div className="country-comparator-flag-color-row">
                            <label>
                              <span>{t('Couleur personnalisée')}</span>
                              <input
                                type="color"
                                value={filter.colorDraft}
                                onChange={(event) =>
                                  updateFilter(filter.id, (current) => ({
                                    ...current,
                                    colorDraft: event.target.value
                                  }))
                                }
                                aria-label={t('Choisir une couleur de drapeau')}
                              />
                            </label>
                            <button
                              type="button"
                              disabled={hasDraftColor}
                              onClick={() =>
                                updateFilter(filter.id, (current) => ({
                                  ...current,
                                  flagColors: hasDraftColor
                                    ? current.flagColors
                                    : [
                                        ...current.flagColors,
                                        { kind: 'wheel', color: current.colorDraft }
                                      ]
                                }))
                              }
                            >
                              {t('Ajouter la couleur')}
                            </button>
                          </div>
                          <div
                            className="country-comparator-flag-color-options"
                            aria-label={t('Couleurs du drapeau')}
                          >
                            {flagNamedColorOptions.map((option) => {
                              const active = filter.flagColors.some(
                                (item) => item.kind === 'named' && item.id === option.id
                              )
                              return (
                                <button
                                  key={option.id}
                                  type="button"
                                  className={active ? 'is-active' : undefined}
                                  aria-pressed={active}
                                  onClick={() =>
                                    updateFilter(filter.id, (current) => ({
                                      ...current,
                                      flagColors: active
                                        ? current.flagColors.filter(
                                            (item) => item.kind !== 'named' || item.id !== option.id
                                          )
                                        : [
                                            ...current.flagColors,
                                            {
                                              kind: 'named',
                                              id: option.id as FlagNamedColorFilterId
                                            }
                                          ]
                                    }))
                                  }
                                >
                                  <i style={{ backgroundColor: option.swatch }} />
                                  {t(option.label)}
                                </button>
                              )
                            })}
                          </div>
                          {filter.flagColors.length > 0 && (
                            <div className="country-comparator-flag-active-colors">
                              <span>{t('Toutes les couleurs sélectionnées sont requises')}</span>
                              {filter.flagColors.map((item, index) => {
                                const title =
                                  item.kind === 'named'
                                    ? t(
                                        flagNamedColorOptions.find(
                                          (option) => option.id === item.id
                                        )?.label ?? item.id
                                      )
                                    : item.color
                                return (
                                  <button
                                    key={`${item.kind}-${item.kind === 'named' ? item.id : item.color}-${index}`}
                                    type="button"
                                    title={`${t('Retirer le filtre')} ${title}`}
                                    aria-label={`${t('Retirer le filtre de couleur')} ${title}`}
                                    style={{
                                      backgroundColor:
                                        item.kind === 'named'
                                          ? flagNamedColorOptions.find(
                                              (option) => option.id === item.id
                                            )?.swatch
                                          : item.color
                                    }}
                                    onClick={() =>
                                      updateFilter(filter.id, (current) => ({
                                        ...current,
                                        flagColors: current.flagColors.filter(
                                          (_, colorIndex) => colorIndex !== index
                                        )
                                      }))
                                    }
                                  />
                                )
                              })}
                            </div>
                          )}
                          <label className="country-comparator-flag-band-count">
                            <span>
                              {t('Nombre de bandes')} ·{' '}
                              {filter.bandCount === 0 ? t('Tous') : filter.bandCount}
                            </span>
                            <input
                              type="range"
                              min={0}
                              max={maxFlagBandCount}
                              step={1}
                              value={filter.bandCount}
                              onChange={(event) =>
                                updateFilter(filter.id, (current) => ({
                                  ...current,
                                  bandCount: Number(event.target.value)
                                }))
                              }
                            />
                          </label>
                          <div className="country-comparator-flag-directions">
                            {(
                              [
                                ['horizontal', 'Horizontales'],
                                ['vertical', 'Verticales'],
                                ['oblique', 'Obliques']
                              ] as const
                            ).map(([direction, label]) => (
                              <label key={direction}>
                                <input
                                  type="checkbox"
                                  checked={filter.bandDirections.includes(direction)}
                                  onChange={() =>
                                    updateFilter(filter.id, (current) => ({
                                      ...current,
                                      bandDirections: current.bandDirections.includes(direction)
                                        ? current.bandDirections.filter(
                                            (item) => item !== direction
                                          )
                                        : [...current.bandDirections, direction]
                                    }))
                                  }
                                />
                                {t(label)}
                              </label>
                            ))}
                          </div>
                          <FlagRatioFilter
                            availableRatios={availableFlagRatios}
                            availablePolygonShapes={availablePolygonShapes}
                            selectedRatioRange={filter.ratioRange}
                            selectedPolygon={filter.polygon}
                            onRatioRangeChange={(range) =>
                              updateFilter(filter.id, (current) => ({
                                ...current,
                                ratioRange: range
                              }))
                            }
                            onPolygonChange={(polygon) =>
                              updateFilter(filter.id, (current) => ({ ...current, polygon }))
                            }
                            disabled={false}
                          />
                        </div>
                      )}
                    </div>
                  )
                })}

                {activeFilters.length >= 2 && (
                  <div className="country-comparator-filter-controls">
                    <label className="country-comparator-filter-simple-mode">
                      <span>{t('Logique')}</span>
                      <select
                        value={hasAdvancedFilterRules ? 'advanced' : simpleFilterLogic}
                        onChange={(event) => {
                          const nextLogic = event.target.value
                          if (nextLogic !== 'union' && nextLogic !== 'intersection') return
                          setSimpleFilterLogic(nextLogic)
                          setFilterRelationOverrides({})
                          setCustomRelationEditors({})
                          setFilterGroups([])
                          setExcludedFilteredAlpha2([])
                        }}
                      >
                        <option value="union">{t('+ · Au moins un filtre')}</option>
                        <option value="intersection">{t('ET · Tous les filtres')}</option>
                        {hasAdvancedFilterRules && (
                          <option value="advanced">{t('Avancé personnalisé')}</option>
                        )}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="country-comparator-advanced-toggle"
                      aria-label={t(
                        isAdvancedFilterOpen
                          ? 'Masquer le calculateur avancé'
                          : 'Afficher le calculateur avancé'
                      )}
                      aria-expanded={isAdvancedFilterOpen}
                      aria-controls="country-comparator-filter-calculator-content"
                      onClick={() => setIsAdvancedFilterOpen((current) => !current)}
                    >
                      {t('Avancé')}{' '}
                      <span aria-hidden="true">{isAdvancedFilterOpen ? '⌃' : '⌄'}</span>
                    </button>
                  </div>
                )}

                {activeFilters.length >= 2 && (
                  <section
                    id="country-comparator-filter-calculator-content"
                    className="country-comparator-filter-calculator"
                    aria-label={t('Calculateur avancé')}
                    hidden={!isAdvancedFilterOpen}
                  >
                    <p className="country-comparator-filter-calculator-heading">
                      {t(
                        'Choisis une relation entre chaque paire ; sans parenthèses, les relations sont évaluées de gauche à droite.'
                      )}
                    </p>
                    <div className="country-comparator-filter-relations">
                      {activeFilters.slice(0, -1).map((filter, index) => {
                        const nextFilter = activeFilters[index + 1]
                        const relationKey = `${filter.id}::${nextFilter.id}`
                        const regions = getFilterRelationRegions(filter, nextFilter)
                        const matchingOperation = comparatorFilterOperations.find(
                          (operation) =>
                            operation.regions.length === regions.length &&
                            operation.regions.every((region) => regions.includes(region))
                        )
                        const isCustom = customRelationEditors[relationKey] ?? !matchingOperation
                        return (
                          <div className="country-comparator-filter-relation" key={relationKey}>
                            <span className="country-comparator-filter-relation-pair">
                              {t('Filtre')} {index + 1} <span aria-hidden="true">↔</span>{' '}
                              {t('Filtre')} {index + 2}
                            </span>
                            <label>
                              <span>{t('Relation')}</span>
                              <select
                                value={
                                  customRelationEditors[relationKey]
                                    ? 'custom'
                                    : (matchingOperation?.id ?? 'custom')
                                }
                                onChange={(event) => {
                                  const operation = comparatorFilterOperations.find(
                                    (item) => item.id === event.target.value
                                  )
                                  setFilterRelationOverrides((current) => ({
                                    ...current,
                                    [relationKey]:
                                      operation?.regions ?? simpleFilterRegions[simpleFilterLogic]
                                  }))
                                  setCustomRelationEditors((current) => ({
                                    ...current,
                                    [relationKey]: !operation
                                  }))
                                  setExcludedFilteredAlpha2([])
                                }}
                              >
                                <option value="custom">{t('Personnalisée')}</option>
                                {comparatorFilterOperations.map((operation) => (
                                  <option key={operation.id} value={operation.id}>
                                    {t(operation.label)}
                                  </option>
                                ))}
                              </select>
                            </label>
                            {isCustom && (
                              <div
                                className="country-comparator-filter-truth-grid"
                                role="group"
                                aria-label={t('Zones de résultat à inclure')}
                              >
                                {comparatorFilterRegions.map((region) => {
                                  const checked = regions.includes(region.id)
                                  return (
                                    <label
                                      key={region.id}
                                      className={checked ? 'is-active' : undefined}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => {
                                          setFilterRelationOverrides((current) => ({
                                            ...current,
                                            [relationKey]: checked
                                              ? regions.filter((item) => item !== region.id)
                                              : [...regions, region.id]
                                          }))
                                          setExcludedFilteredAlpha2([])
                                        }}
                                      />
                                      <span>{t(region.label)}</span>
                                    </label>
                                  )
                                })}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                    <div className="country-comparator-filter-groups">
                      <strong>{t('Groupes parenthésés')}</strong>
                      {activeFilterGroups.map((group, groupIndex) => (
                        <div className="country-comparator-filter-group-row" key={group.id}>
                          <strong>
                            {t('Parenthèse')} {groupIndex + 1}
                          </strong>
                          <label>
                            <span>{t('Du filtre')}</span>
                            <select
                              value={group.startFilterId}
                              onChange={(event) =>
                                updateFilterGroupEndpoint(group.id, 'start', event.target.value)
                              }
                            >
                              {activeFilters
                                .map((filter, index) => ({ filter, index }))
                                .filter(
                                  ({ index }) =>
                                    index < group.endIndex &&
                                    !groupWouldCrossExisting(index, group.endIndex, group.id)
                                )
                                .map(({ filter, index }) => (
                                  <option
                                    key={filter.id}
                                    value={filter.id}
                                  >{`${t('Filtre')} ${index + 1}`}</option>
                                ))}
                            </select>
                          </label>
                          <label>
                            <span>{t('Au filtre')}</span>
                            <select
                              value={group.endFilterId}
                              onChange={(event) =>
                                updateFilterGroupEndpoint(group.id, 'end', event.target.value)
                              }
                            >
                              {activeFilters
                                .map((filter, index) => ({ filter, index }))
                                .filter(
                                  ({ index }) =>
                                    index > group.startIndex &&
                                    !groupWouldCrossExisting(group.startIndex, index, group.id)
                                )
                                .map(({ filter, index }) => (
                                  <option
                                    key={filter.id}
                                    value={filter.id}
                                  >{`${t('Filtre')} ${index + 1}`}</option>
                                ))}
                            </select>
                          </label>
                          <button
                            type="button"
                            aria-label={`${t('Retirer le groupe')} ${group.startIndex + 1}–${group.endIndex + 1}`}
                            onClick={() => {
                              setFilterGroups((current) =>
                                current.filter((item) => item.id !== group.id)
                              )
                              setExcludedFilteredAlpha2([])
                            }}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                      <div className="country-comparator-filter-group-builder">
                        <label>
                          <span>{t('Du filtre')}</span>
                          <select
                            value={selectedGroupStart?.id ?? ''}
                            onChange={(event) => setGroupStartFilterId(event.target.value)}
                          >
                            {activeFilters.map((filter, index) => (
                              <option
                                key={filter.id}
                                value={filter.id}
                              >{`${t('Filtre')} ${index + 1}`}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          <span>{t('Au filtre')}</span>
                          <select
                            value={selectedGroupEnd?.id ?? ''}
                            onChange={(event) => setGroupEndFilterId(event.target.value)}
                          >
                            {activeFilters.map((filter, index) => (
                              <option
                                key={filter.id}
                                value={filter.id}
                              >{`${t('Filtre')} ${index + 1}`}</option>
                            ))}
                          </select>
                        </label>
                        <button
                          type="button"
                          disabled={!canAddFilterGroup}
                          onClick={addFilterGroup}
                        >
                          ＋ {t('Ajouter une parenthèse')}
                        </button>
                      </div>
                    </div>
                  </section>
                )}

                {(activeFilters.length > 0 || textQueryConstant !== null) && (
                  <div className="country-comparator-filter-summary" aria-live="polite">
                    <span>
                      {filteredAlpha2.length} {t('pays ajoutés au comparateur')} ·{' '}
                      {filteredCountries.length} {t('correspondances')}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setFilters([])
                        setTextQueryConstant(null)
                        setFilterRelationOverrides({})
                        setCustomRelationEditors({})
                        setFilterGroups([])
                        setIsAdvancedFilterOpen(false)
                        setExcludedFilteredAlpha2([])
                      }}
                    >
                      {t('Effacer les filtres')}
                    </button>
                  </div>
                )}
                {(activeFilters.length > 0 || textQueryConstant !== null) && (
                  <details className="country-comparator-filter-explanation">
                    <summary>
                      {t('Comprendre les correspondances')} · {filteredCountries.length}
                    </summary>
                    <p className="country-comparator-filter-expression">
                      {filterExpressionSummary}
                    </p>
                    {filteredCountries.length > 0 ? (
                      <ul>
                        {filteredCountries.map((country) => (
                          <li key={country.alpha2}>
                            <strong>{country.name}</strong>
                            <span>
                              {activeFilters
                                .map((filter, index) =>
                                  matchesFilter(country, filter)
                                    ? `${t('Filtre')} ${index + 1} ✓`
                                    : `${t('Filtre')} ${index + 1} —`
                                )
                                .join(' · ')}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>{t('Aucun pays ne correspond à cette combinaison.')}</p>
                    )}
                  </details>
                )}
              </>
            ) : (
              <div className="country-comparator-text-query">
                <div className="country-comparator-text-query-label-row">
                  <label htmlFor="country-comparator-text-query">{t('Écris tes filtres')}</label>
                  <button
                    type="button"
                    className="country-comparator-text-query-help-toggle"
                    aria-label={t('Aide sur les mots reconnus')}
                    aria-expanded={isTextQueryHelpOpen}
                    aria-controls="country-comparator-text-query-reference"
                    onClick={() => setIsTextQueryHelpOpen((open) => !open)}
                  >
                    ?
                  </button>
                </div>
                {isTextQueryHelpOpen && (
                  <aside
                    className="country-comparator-text-query-reference"
                    id="country-comparator-text-query-reference"
                    aria-label={t('Syntaxe des filtres texte')}
                  >
                    <p>{t('Champs et valeurs : choisis-les dans les suggestions.')}</p>
                    <p>
                      {t(
                        'Opérateurs texte : contient / contains / contiene ; est / equals / equal / is / es / exactement / exactly ; ne + contains / contiene + pas ; n’est pas / n’est / is not / isn’t / isnt / noes. Raccourci continent : appartient, belongs [to], pertenece [a].'
                      )}
                    </p>
                    <p>
                      {t(
                        'Opérateurs numériques : <, <=, >, >=, =, !=, ≠ ; entre / between. Suffixes : k, m / million / millions, bn / milliard / milliards. Virgule ou point décimal.'
                      )}
                    </p>
                    <p>
                      {t(
                        'Drapeaux : couleur / color / colour ; bandes / bands / franjas / rayures / stripes ; proportion / proportions / proporciones / ratio ; forme / shape / outline. Directions : horizontale(s) / horizontal / horizontally ; verticale(s) / vertical / vertically ; oblique(s) / diagonal(s) / diagonale(s).'
                      )}
                    </p>
                    <p>
                      {t(
                        'Logique : et / and / y ; ou / or / o ; non / not / pas / no avant un critère ou un groupe entre parenthèses. Constantes : tous les pays / all countries / todos los paises ; aucun pays / no countries / ningun pais.'
                      )}
                    </p>
                    <p>
                      {t(
                        'Écris champ + opérateur + valeur, par exemple : continent n’est pas Europe. Les parenthèses regroupent les critères ; ET est évalué avant OU. Les accents sont ignorés. Mets les valeurs composées de plusieurs mots entre guillemets, par exemple : capitale n’est pas "Port of Spain".'
                      )}
                    </p>
                  </aside>
                )}
                <div className="country-comparator-text-query-input-wrap">
                  <input
                    id="country-comparator-text-query"
                    ref={textFilterInputRef}
                    type="search"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={textSuggestionsOpen && textFilterSuggestions.length > 0}
                    aria-controls="country-comparator-text-suggestions"
                    aria-activedescendant={
                      highlightedTextFilterSuggestion
                        ? `country-comparator-text-suggestion-${activeTextSuggestionIndex}`
                        : undefined
                    }
                    autoComplete="off"
                    value={textFilterQuery}
                    placeholder={t('Exemple : continent est Europe et population > 50 000 000')}
                    onFocus={() => setTextSuggestionsOpen(true)}
                    onChange={(event) => applyTextFilterQuery(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'ArrowDown' && textFilterSuggestions.length > 0) {
                        event.preventDefault()
                        setTextSuggestionsOpen(true)
                        setActiveTextSuggestionIndex(
                          (index) => (index + 1) % textFilterSuggestions.length
                        )
                      } else if (event.key === 'ArrowUp' && textFilterSuggestions.length > 0) {
                        event.preventDefault()
                        setTextSuggestionsOpen(true)
                        setActiveTextSuggestionIndex(
                          (index) =>
                            (index - 1 + textFilterSuggestions.length) %
                            textFilterSuggestions.length
                        )
                      } else if (event.key === 'Enter' && highlightedTextFilterSuggestion) {
                        event.preventDefault()
                        applyTextFilterQuery(highlightedTextFilterSuggestion.insertion)
                        setTextSuggestionsOpen(true)
                      } else if (event.key === 'Escape') {
                        setTextSuggestionsOpen(false)
                      }
                    }}
                  />
                  {textSuggestionsOpen && textFilterSuggestions.length > 0 && (
                    <ul
                      className="country-comparator-text-suggestions"
                      id="country-comparator-text-suggestions"
                      ref={textSuggestionsListRef}
                      role="listbox"
                      onPointerMove={(event) => {
                        const list = event.currentTarget
                        if (event.pointerType !== 'mouse') return

                        const bounds = list.getBoundingClientRect()
                        const edgeZoneRatio = 0.375
                        const edgeZoneHeight = bounds.height * edgeZoneRatio
                        const topPenetration = Math.max(
                          0,
                          Math.min(
                            1,
                            (bounds.top + edgeZoneHeight - event.clientY) / edgeZoneHeight
                          )
                        )
                        const bottomPenetration = Math.max(
                          0,
                          Math.min(
                            1,
                            (event.clientY - (bounds.bottom - edgeZoneHeight)) / edgeZoneHeight
                          )
                        )
                        const isNearCenter = Math.abs(topPenetration - bottomPenetration) < 0.02
                        const penetration = isNearCenter
                          ? 0
                          : Math.max(topPenetration, bottomPenetration)
                        const scrollDirection = isNearCenter
                          ? 0
                          : topPenetration > bottomPenetration
                            ? -1
                            : 1
                        const firstSuggestion = list.querySelector('button')
                        const suggestionRowHeight =
                          firstSuggestion?.getBoundingClientRect().height ?? 32
                        const edgeBoost = Math.max(0, (penetration - 0.85) / 0.15)
                        const linesPerSecond = 2 * penetration ** 2 + edgeBoost ** 2
                        textSuggestionsScrollSpeedRef.current =
                          scrollDirection *
                          suggestionRowHeight *
                          linesPerSecond *
                          (scrollDirection > 0 ? 1.5 : 1)

                        const isAtScrollEdge = (target: HTMLElement, speed: number): boolean =>
                          speed < 0
                            ? target.scrollTop <= 0
                            : target.scrollTop + target.clientHeight >= target.scrollHeight

                        if (
                          textSuggestionsScrollSpeedRef.current === 0 ||
                          isAtScrollEdge(list, textSuggestionsScrollSpeedRef.current)
                        ) {
                          if (textSuggestionsScrollFrameRef.current !== null) {
                            cancelAnimationFrame(textSuggestionsScrollFrameRef.current)
                            textSuggestionsScrollFrameRef.current = null
                          }
                          textSuggestionsLastFrameTimeRef.current = null
                          return
                        }

                        if (textSuggestionsScrollFrameRef.current !== null) return

                        const scrollGently = (time: number): void => {
                          const currentList = textSuggestionsListRef.current
                          const lastTime = textSuggestionsLastFrameTimeRef.current
                          const speed = textSuggestionsScrollSpeedRef.current
                          if (!currentList || speed === 0 || isAtScrollEdge(currentList, speed)) {
                            textSuggestionsScrollFrameRef.current = null
                            textSuggestionsLastFrameTimeRef.current = null
                            return
                          }

                          if (lastTime !== null) {
                            currentList.scrollTop += (speed * Math.min(time - lastTime, 40)) / 1000
                          }
                          textSuggestionsLastFrameTimeRef.current = time
                          textSuggestionsScrollFrameRef.current =
                            requestAnimationFrame(scrollGently)
                        }

                        textSuggestionsLastFrameTimeRef.current = null
                        textSuggestionsScrollFrameRef.current = requestAnimationFrame(scrollGently)
                      }}
                      onPointerLeave={() => {
                        textSuggestionsScrollSpeedRef.current = 0
                        textSuggestionsLastFrameTimeRef.current = null
                        if (textSuggestionsScrollFrameRef.current !== null) {
                          cancelAnimationFrame(textSuggestionsScrollFrameRef.current)
                          textSuggestionsScrollFrameRef.current = null
                        }
                      }}
                    >
                      {textFilterSuggestions.map((suggestion, index) => (
                        <li key={`${suggestion.insertion}-${index}`}>
                          <button
                            type="button"
                            id={`country-comparator-text-suggestion-${index}`}
                            className={
                              index === activeTextSuggestionIndex ? 'is-active' : undefined
                            }
                            role="option"
                            aria-selected={index === activeTextSuggestionIndex}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => {
                              applyTextFilterQuery(suggestion.insertion)
                              setTextSuggestionsOpen(true)
                              textFilterInputRef.current?.focus()
                            }}
                          >
                            {suggestion.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <p className="country-comparator-text-query-help">
                  {t(
                    'Utilise les champs, opérateurs et valeurs proposés. ET, OU, « n’est pas » et les parenthèses combinent les critères.'
                  )}
                </p>
                {textFilterError && (
                  <p className="country-comparator-text-query-error" role="status">
                    {textFilterError}
                  </p>
                )}
                {textFilterNotice && (
                  <p className="country-comparator-text-query-notice" role="status">
                    {textFilterNotice}
                  </p>
                )}
                {activeFilters.length > 0 && (
                  <div className="country-comparator-filter-summary" aria-live="polite">
                    <span>
                      {filteredAlpha2.length} {t('pays ajoutés au comparateur')} ·{' '}
                      {filteredCountries.length} {t('correspondances')}
                    </span>
                    <button type="button" onClick={() => applyTextFilterQuery('')}>
                      {t('Effacer les filtres')}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {selectedCountries.length > 0 ? (
            <ul className="country-comparator-selected-list">
              {selectedCountries.map((country) => (
                <li key={country.alpha2}>
                  <img src={getFlagImageSource(country.alpha2)} alt="" aria-hidden="true" />
                  <span>{country.name}</span>
                  <button
                    type="button"
                    aria-label={`${t('Retirer')} ${country.name}`}
                    onClick={() => removeComparedCountry(country.alpha2)}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="country-comparator-empty-hint">
              {t('Recherche un pays pour commencer la comparaison.')}
            </p>
          )}
        </section>

        <section className="country-comparator-fields">
          <div className="country-comparator-section-heading">
            <div>
              <span className="section-label">{t('INFORMATIONS')}</span>
              <h2>{t('Éléments à comparer')}</h2>
            </div>
            <div className="country-comparator-field-search">
              <input
                type="search"
                value={fieldSearch}
                placeholder={t('Rechercher un élément à comparer…')}
                aria-label={t('Rechercher un élément à comparer')}
                autoComplete="off"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={fieldSearchIsOpen && fieldSearchQuery.length > 0}
                aria-controls="country-comparator-field-suggestions"
                aria-activedescendant={
                  highlightedFieldSuggestion
                    ? `country-comparator-field-${highlightedFieldSuggestion.id}`
                    : undefined
                }
                onFocus={() => setFieldSearchIsOpen(true)}
                onChange={(event) => {
                  setFieldSearch(event.target.value)
                  setActiveFieldSuggestionIndex(0)
                  setFieldSearchIsOpen(true)
                }}
                onBlur={() => setFieldSearchIsOpen(false)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    setFieldSearchIsOpen(false)
                  } else if (event.key === 'ArrowDown' && fieldSuggestions.length > 0) {
                    event.preventDefault()
                    setActiveFieldSuggestionIndex((index) => (index + 1) % fieldSuggestions.length)
                  } else if (event.key === 'ArrowUp' && fieldSuggestions.length > 0) {
                    event.preventDefault()
                    setActiveFieldSuggestionIndex(
                      (index) => (index - 1 + fieldSuggestions.length) % fieldSuggestions.length
                    )
                  } else if (event.key === 'Enter' && highlightedFieldSuggestion) {
                    event.preventDefault()
                    addCompareField(highlightedFieldSuggestion.id)
                  }
                }}
              />
              {fieldSearchIsOpen && fieldSearchQuery.length > 0 && (
                <ul
                  id="country-comparator-field-suggestions"
                  className="country-comparator-field-suggestions"
                  role="listbox"
                >
                  {fieldSuggestions.length > 0 ? (
                    fieldSuggestions.map((field, index) => (
                      <li key={field.id}>
                        <button
                          id={`country-comparator-field-${field.id}`}
                          className={
                            index ===
                            Math.min(activeFieldSuggestionIndex, fieldSuggestions.length - 1)
                              ? 'is-active'
                              : undefined
                          }
                          type="button"
                          role="option"
                          aria-selected={false}
                          onMouseEnter={() => setActiveFieldSuggestionIndex(index)}
                          onPointerDown={(event) => event.preventDefault()}
                          onClick={() => addCompareField(field.id)}
                        >
                          <span>{t(field.label)}</span>
                          <span aria-hidden="true">＋</span>
                        </button>
                      </li>
                    ))
                  ) : (
                    <li className="country-comparator-field-no-suggestions">
                      {t('Aucun élément correspondant à ajouter.')}
                    </li>
                  )}
                </ul>
              )}
            </div>
          </div>
          <div className="country-comparator-field-options">
            {compareFields.map((field) => (
              <button
                key={field.id}
                type="button"
                className={selectedFields.includes(field.id) ? 'is-selected' : undefined}
                aria-pressed={selectedFields.includes(field.id)}
                onClick={() => toggleField(field.id)}
              >
                <span aria-hidden="true">{selectedFields.includes(field.id) ? '✓' : '+'}</span>
                {t(field.label)}
              </button>
            ))}
          </div>
        </section>

        <section className="country-comparator-results" aria-live="polite">
          {selectedCountries.length === 0 || selectedFields.length === 0 ? (
            <div className="country-comparator-empty-state">
              {selectedCountries.length === 0
                ? t('Ajoute au moins un pays pour afficher le tableau.')
                : t('Choisis au moins une information à comparer.')}
            </div>
          ) : (
            <>
              <div className="country-comparator-sort">
                <label htmlFor="country-comparator-sort">{t('Tri')}</label>
                <select
                  id="country-comparator-sort"
                  value={`${effectiveSortChoice.field}:${effectiveSortChoice.direction}`}
                  onChange={(event) => setSortChoice(event.currentTarget.value)}
                >
                  <option value="name:asc">{t('Pays · ordre alphabétique')} (A → Z)</option>
                  <option value="name:desc">{t('Pays · ordre alphabétique')} (Z → A)</option>
                  {selectedFields.map((fieldId) => {
                    const field = compareFields.find((item) => item.id === fieldId)!
                    const categoryOptions = sortCategoryOptions.find(
                      (item) => item.field === fieldId
                    )
                    if (categoryOptions) {
                      return (
                        <optgroup key={field.id} label={t(field.label)}>
                          <option value={`${field.id}:categories`}>
                            {t('Ordre personnalisé des valeurs')}
                          </option>
                        </optgroup>
                      )
                    }
                    return (
                      <optgroup key={field.id} label={t(field.label)}>
                        <option value={`${field.id}:asc`}>{t('Ordre croissant')}</option>
                        <option value={`${field.id}:desc`}>{t('Ordre décroissant')}</option>
                      </optgroup>
                    )
                  })}
                </select>
              </div>
              {categorySortField && (
                <ComparatorCategoryOrderEditor
                  availableCategories={activeCategoryOptions}
                  orderedCategories={activeCategoryOrder}
                  onOrderChange={(nextOrder) => updateCategoryOrder(categorySortField, nextOrder)}
                />
              )}
              <div className="country-comparator-table-scroll">
                <table className="country-comparator-table">
                  <thead>
                    <tr>
                      <th scope="col">{t('Pays')}</th>
                      {selectedFields.map((fieldId) => {
                        const field = compareFields.find((item) => item.id === fieldId)!
                        return (
                          <th key={field.id} scope="col">
                            {t(field.label)}
                          </th>
                        )
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {sortedSelectedCountries.map((country) => (
                      <tr key={country.alpha2}>
                        <th scope="row">
                          <div className="country-comparator-country-name">
                            <img
                              src={getFlagImageSource(country.alpha2)}
                              alt=""
                              aria-hidden="true"
                            />
                            <span>{country.name}</span>
                          </div>
                        </th>
                        {selectedFields.map((fieldId) => (
                          <td key={fieldId}>{renderFieldValue(country, fieldId)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <p className="country-comparator-note">
            {t(
              'Les mesures géographiques sont approximatives ; les données absentes sont indiquées comme indisponibles.'
            )}
          </p>
        </section>
      </main>
    </div>
  )
}
