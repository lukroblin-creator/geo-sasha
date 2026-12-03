import { useMemo, useState } from 'react'
import WorldMap from './WorldMapLoader'
import countryCatalog from '../data/quiz/countryCatalog.json'
import {
  getContinentIdForCountry,
  getContinentLabelForCountry,
  quizRegions,
  type QuizRegion
} from '../data/quiz/countryContinents'
import {
  countHistorySessionsByMode,
  getCountryStatsForRegion,
  getQuizHistoryForContinent
} from '../data/quiz/regionalStatistics'
import type { QuizMode, QuizProgress } from '../data/quiz/progress'
import type { CountryQuizStatsByAlpha2 } from '../data/quiz/countryQuizStats'
import type { QuizHistoryEntry } from '../data/quiz/quizHistory'
import type { QuizPreset } from '../data/quiz/presets'
import { formatDuration } from '../data/quiz/quizTiming'
import {
  getSimpleQuizStatistics,
  type SimpleQuizStatisticsFilters
} from '../data/quiz/simpleQuizStatistics'
import type {
  SimpleQuizCategory,
  SimpleQuizDifficulty,
  SimpleQuizPlayStyle
} from '../data/quiz/simpleQuiz'
import { QuizRewardsPanel } from './QuizRewardsPanel'
import { useLanguage, type AppLanguage } from '../data/i18n'
import { AppModeSwitcher, type AppPrimaryMode } from './AppModeSwitcher'
import { StatisticsRadarChart } from './StatisticsRadarChart'
import {
  buildCountryQuizStatsFromHistory,
  filterQuizHistoryByPeriod,
  type StatisticsPeriod
} from '../data/quiz/statisticsPeriod'

type StatisticsViewProps = {
  countryStats: CountryQuizStatsByAlpha2
  quizProgress: QuizProgress
  globeMode: boolean
  onToggleGlobeMode: () => void
  onReturn: () => void
  onOpenCountryQuiz: (alpha2: string) => void
  onModeChange: (mode: AppPrimaryMode) => void
  quizHistory: QuizHistoryEntry[]
  savedPresets: QuizPreset[]
}

type CountryRow = {
  alpha2: string
  sourceFeatureId: number
  name: string
  continent: string
  answered: number
  correct: number
  pointsEarned: number
  pointsPossible: number
  rate: number | null
}

const modeLabels: Record<QuizMode, string> = {
  flags: 'Drapeaux',
  capitals: 'Capitales',
  custom: 'Quiz personnalisé',
  knowledge: 'Quiz pays',
  estimation: 'Mode estimation',
  'draw-borders': 'Dessine les frontières'
}
const quizModes: QuizMode[] = [
  'flags',
  'capitals',
  'custom',
  'knowledge',
  'estimation',
  'draw-borders'
]
const countryQuizModes: QuizMode[] = ['flags', 'capitals', 'custom', 'knowledge']
const simpleCategoryLabels: Record<SimpleQuizCategory, string> = {
  country: 'Pays',
  capital: 'Capitales',
  flag: 'Drapeaux',
  marine: 'Océans et mers'
}
const simplePlayStyleLabels: Record<SimpleQuizPlayStyle, string> = {
  find: 'Trouver',
  eliminate: 'Éliminer',
  choices: 'Propositions'
}
const simpleDifficultyLabels: Record<SimpleQuizDifficulty, string> = {
  easy: 'Facile',
  medium: 'Moyen',
  expert: 'Expert'
}

function percent(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)} %`
}

function formatHistoryDate(value: string, language: AppLanguage): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function getCountryRows(stats: CountryQuizStatsByAlpha2, language: AppLanguage): CountryRow[] {
  const countryNames = new Intl.DisplayNames([language], { type: 'region' })
  return countryCatalog.map((country) => {
    const countryStats = stats[country.alpha2]
    const answered = countryStats?.answered ?? 0
    const correct = countryStats?.correct ?? 0
    const pointsEarned = countryStats?.pointsEarned ?? correct
    const pointsPossible = countryStats?.pointsPossible ?? answered
    return {
      alpha2: country.alpha2,
      sourceFeatureId: country.sourceFeatureId,
      name: countryNames.of(country.alpha2) ?? country.countryName,
      continent: getContinentLabelForCountry(country.alpha2) ?? 'Autre',
      answered,
      correct,
      pointsEarned,
      pointsPossible,
      rate: pointsPossible ? pointsEarned / pointsPossible : null
    }
  })
}

export function StatisticsView({
  countryStats,
  quizProgress,
  globeMode,
  onToggleGlobeMode,
  onReturn,
  onOpenCountryQuiz,
  onModeChange,
  quizHistory,
  savedPresets
}: StatisticsViewProps): React.JSX.Element {
  const { language, t } = useLanguage()
  const [page, setPage] = useState<
    'countries' | 'radar' | 'history' | 'preset' | 'simple' | 'best-times' | 'rewards'
  >('countries')
  const [statisticsPeriod, setStatisticsPeriod] = useState<StatisticsPeriod>('global')
  const [selectedPresetKey, setSelectedPresetKey] = useState('')
  const [selectedAlpha2, setSelectedAlpha2] = useState<string | null>(null)
  const [selectedContinent, setSelectedContinent] = useState<QuizRegion>('world')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<'name' | 'lowest' | 'highest'>('lowest')
  const [showAdvancedStatistics, setShowAdvancedStatistics] = useState(false)
  const [showPresetTimeChart, setShowPresetTimeChart] = useState(false)
  const [selectedPresetTimingKey, setSelectedPresetTimingKey] = useState('')
  const [bestTimeMode, setBestTimeMode] = useState<'all' | 'stopwatch' | 'countdown'>('all')
  const [bestTimePreset, setBestTimePreset] = useState('all')
  const [bestTimeConfiguration, setBestTimeConfiguration] = useState('all')
  const [simpleFilters, setSimpleFilters] = useState<SimpleQuizStatisticsFilters>({
    category: 'all',
    playStyle: 'all',
    region: 'all',
    difficulty: 'all',
    territoryScope: 'all'
  })

  const periodHistory = useMemo(
    () => filterQuizHistoryByPeriod(quizHistory, statisticsPeriod),
    [quizHistory, statisticsPeriod]
  )
  const periodCountryStats = useMemo(
    () =>
      statisticsPeriod === 'global'
        ? countryStats
        : buildCountryQuizStatsFromHistory(periodHistory),
    [countryStats, periodHistory, statisticsPeriod]
  )
  const rows = useMemo(
    () => getCountryRows(periodCountryStats, language),
    [periodCountryStats, language]
  )
  const scopedRows = rows.filter(
    (country) =>
      selectedContinent === 'world' ||
      getContinentIdForCountry(country.alpha2) === selectedContinent
  )
  const playedRows = scopedRows.filter((country) => country.answered > 0)
  const scopedCountryStats = useMemo(
    () => getCountryStatsForRegion(periodCountryStats, selectedContinent),
    [periodCountryStats, selectedContinent]
  )
  const regionalHistory = useMemo(
    () =>
      selectedContinent === 'world'
        ? periodHistory
        : getQuizHistoryForContinent(periodHistory, selectedContinent),
    [periodHistory, selectedContinent]
  )
  const regionalSessionCounts = useMemo(
    () => countHistorySessionsByMode(regionalHistory),
    [regionalHistory]
  )
  const totalAnswered = playedRows.reduce((sum, country) => sum + country.answered, 0)
  const totalCorrect = playedRows.reduce((sum, country) => sum + country.correct, 0)
  const totalPointsEarned = playedRows.reduce((sum, country) => sum + country.pointsEarned, 0)
  const totalPointsPossible = playedRows.reduce((sum, country) => sum + country.pointsPossible, 0)
  const overallRate = totalPointsPossible ? totalPointsEarned / totalPointsPossible : null
  const borderlessPrecision = periodHistory.reduce(
    (aggregate, entry) => ({
      total: aggregate.total + (entry.borderlessMapPrecision?.total ?? 0),
      samples: aggregate.samples + (entry.borderlessMapPrecision?.samples ?? 0)
    }),
    { total: 0, samples: 0 }
  )
  const borderlessPrecisionRate = borderlessPrecision.samples
    ? borderlessPrecision.total / borderlessPrecision.samples / 100
    : null
  const totalCompletedSessions =
    selectedContinent === 'world' && statisticsPeriod === 'global'
      ? Object.values(quizProgress).reduce((sum, mode) => sum + mode.completedSessions, 0)
      : regionalHistory.length
  const selectedCountry = selectedAlpha2
    ? (scopedRows.find((country) => country.alpha2 === selectedAlpha2) ?? null)
    : null
  const selectedStats = selectedAlpha2 ? scopedCountryStats[selectedAlpha2] : undefined
  const countryBySourceId = new Map(
    countryCatalog.map((country) => [country.sourceFeatureId, country.alpha2])
  )

  const filteredRows = scopedRows
    .filter((country) =>
      country.name.toLocaleLowerCase(language).includes(search.toLocaleLowerCase(language))
    )
    .sort((first, second) => {
      if (sort === 'lowest') {
        return (
          (first.rate ?? 2) - (second.rate ?? 2) || first.name.localeCompare(second.name, language)
        )
      }
      if (sort === 'highest') {
        return (
          (second.rate ?? -1) - (first.rate ?? -1) ||
          first.name.localeCompare(second.name, language)
        )
      }
      return first.name.localeCompare(second.name, language)
    })

  const weakestCountries = [...playedRows]
    .sort((first, second) => (first.rate ?? 0) - (second.rate ?? 0))
    .slice(0, 5)
  const strongestCountries = [...playedRows]
    .sort((first, second) => (second.rate ?? 0) - (first.rate ?? 0))
    .slice(0, 5)

  const presetChoices = useMemo(() => {
    const choices = new Map<string, string>()
    savedPresets.forEach((preset) => choices.set(preset.id, preset.name))
    periodHistory.forEach((entry) => {
      if (entry.presetId) choices.set(entry.presetId, entry.presetName ?? entry.presetId)
    })
    return [...choices.entries()].map(([id, name]) => ({ id, name }))
  }, [periodHistory, savedPresets])
  const activePresetKey = presetChoices.some(({ id }) => id === selectedPresetKey)
    ? selectedPresetKey
    : (presetChoices[0]?.id ?? '')
  const presetHistory = periodHistory
    .filter((entry) => entry.presetId === activePresetKey)
    .sort((first, second) => first.completedAt.localeCompare(second.completedAt))
  const presetPercentages = presetHistory.map((entry) =>
    entry.total > 0 ? (entry.score / entry.total) * 100 : 0
  )
  const presetAverage = presetPercentages.length
    ? presetPercentages.reduce((sum, value) => sum + value, 0) / presetPercentages.length
    : null
  const presetBest = presetPercentages.length ? Math.max(...presetPercentages) : null
  const presetLatest = presetPercentages[presetPercentages.length - 1] ?? null
  const timedPresetHistory = periodHistory.filter(
    (entry) =>
      entry.presetId === activePresetKey &&
      entry.timing &&
      entry.timing.settings.mode !== 'none' &&
      entry.comparisonKey
  )
  const presetTimingChoices = [
    ...new Map(
      timedPresetHistory.map((entry) => [
        entry.comparisonKey!,
        {
          key: entry.comparisonKey!,
          label: `${entry.timing!.settings.mode === 'stopwatch' ? t('Chrono') : `${t('Minuteur')} · ${t(entry.timing!.settings.scope === 'question' ? 'Par question' : 'Partie entière')} · ${entry.timing!.settings.limitSeconds} s`} · ${entry.region} · ${entry.settings.join(' · ')}`
        }
      ])
    ).values()
  ]
  const activePresetTimingKey = presetTimingChoices.some(
    ({ key }) => key === selectedPresetTimingKey
  )
    ? selectedPresetTimingKey
    : (presetTimingChoices[0]?.key ?? '')
  const presetTimeHistory = timedPresetHistory
    .filter((entry) => entry.comparisonKey === activePresetTimingKey)
    .sort((first, second) => first.completedAt.localeCompare(second.completedAt))
  const timedHistory = periodHistory.filter(
    (entry) => entry.timing && entry.timing.settings.mode !== 'none' && entry.comparisonKey
  )
  const bestTimeCandidates = timedHistory.filter(
    (entry) =>
      (bestTimeMode === 'all' || entry.timing?.settings.mode === bestTimeMode) &&
      (bestTimePreset === 'all' || entry.presetId === bestTimePreset)
  )
  const bestTimeConfigChoices = [
    ...new Map(
      bestTimeCandidates.map((entry) => [
        entry.comparisonKey!,
        {
          key: entry.comparisonKey!,
          label: `${entry.presetName ?? t(modeLabels[entry.mode])} · ${entry.timing!.settings.mode === 'stopwatch' ? t('Chrono') : `${t('Minuteur')} · ${t(entry.timing!.settings.scope === 'question' ? 'Par question' : 'Partie entière')} · ${entry.timing!.settings.limitSeconds} s`} · ${entry.region} · ${entry.settings.join(' · ')}`
        }
      ])
    ).values()
  ]
  const effectiveBestTimeConfiguration = bestTimeConfigChoices.some(
    ({ key }) => key === bestTimeConfiguration
  )
    ? bestTimeConfiguration
    : (bestTimeConfigChoices[0]?.key ?? 'all')
  const bestTimeRows = bestTimeCandidates
    .filter(
      (entry) =>
        effectiveBestTimeConfiguration === 'all' ||
        entry.comparisonKey === effectiveBestTimeConfiguration
    )
    .filter(
      (entry) =>
        !entry.timing?.expired &&
        (entry.timing?.timedOutQuestions ?? 0) === 0 &&
        (entry.timing?.notReachedQuestions ?? 0) === 0
    )
    .sort(
      (first, second) =>
        (first.timing?.elapsedMilliseconds ?? Number.POSITIVE_INFINITY) -
        (second.timing?.elapsedMilliseconds ?? Number.POSITIVE_INFINITY)
    )

  const simpleStatistics = useMemo(
    () => getSimpleQuizStatistics(periodHistory, simpleFilters),
    [periodHistory, simpleFilters]
  )

  const selectCountry = (alpha2: string): void => setSelectedAlpha2(alpha2)

  return (
    <main className={`statistics-screen${page === 'radar' ? ' is-radar-view' : ''}`}>
      <AppModeSwitcher
        active={null}
        onChange={onModeChange}
        pageTitle={t('Statistiques')}
        pageActions={
          <>
            {page === 'countries' && (
              <button
                className="app-mode-statistics"
                type="button"
                onClick={() => setShowAdvancedStatistics((current) => !current)}
              >
                {showAdvancedStatistics
                  ? t('Statistiques essentielles')
                  : t('Statistiques avancées')}
              </button>
            )}
            <button className="app-mode-statistics" type="button" onClick={onReturn}>
              {t('Retour')}
            </button>
          </>
        }
      />

      <nav className="statistics-page-tabs" aria-label={t('Pages de statistiques')}>
        <button
          type="button"
          className={page === 'countries' ? 'is-active' : ''}
          onClick={() => setPage('countries')}
        >
          {t('Progression par pays')}
        </button>
        <button
          type="button"
          className={page === 'radar' ? 'is-active' : ''}
          onClick={() => setPage('radar')}
        >
          {t('Toile d’araignée')}
        </button>
        <button
          type="button"
          className={page === 'history' ? 'is-active' : ''}
          onClick={() => setPage('history')}
        >
          {t('Historique des parties')}
        </button>
        <button
          type="button"
          className={page === 'preset' ? 'is-active' : ''}
          onClick={() => setPage('preset')}
        >
          {t('Évolution par preset')}
        </button>
        <button
          type="button"
          className={page === 'simple' ? 'is-active' : ''}
          onClick={() => setPage('simple')}
        >
          {t('Mode Simple')}
        </button>
        <button
          type="button"
          className={page === 'best-times' ? 'is-active' : ''}
          onClick={() => setPage('best-times')}
        >
          {t('Meilleurs temps')}
        </button>
        <button
          type="button"
          className={page === 'rewards' ? 'is-active' : ''}
          onClick={() => setPage('rewards')}
        >
          {t('Récompenses')}
        </button>
      </nav>

      <div
        className="statistics-period-switch"
        role="group"
        aria-label={t('Période des statistiques')}
      >
        {(
          [
            ['today', 'Aujourd’hui'],
            ['week', 'Cette semaine'],
            ['month', 'Ce mois-ci'],
            ['global', 'Global']
          ] as const
        ).map(([period, label]) => (
          <button
            key={period}
            type="button"
            aria-pressed={statisticsPeriod === period}
            className={statisticsPeriod === period ? 'is-active' : ''}
            onClick={() => setStatisticsPeriod(period)}
          >
            {t(label)}
          </button>
        ))}
      </div>

      {(page === 'countries' || page === 'radar') && (
        <div className="statistics-continent-filter">
          <label htmlFor="statistics-continent">{t('Continent')}</label>
          <select
            id="statistics-continent"
            value={selectedContinent}
            onChange={(event) => {
              setSelectedContinent(event.target.value as QuizRegion)
              setSelectedAlpha2(null)
            }}
          >
            {quizRegions.map((region) => (
              <option key={region.id} value={region.id}>
                {t(region.label)}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="statistics-content">
        {page === 'countries' ? (
          <>
            <section className="statistics-summary" aria-label={t('Résumé des résultats')}>
              <article className="statistics-card">
                <span>
                  {selectedContinent === 'world'
                    ? t('Parties terminées')
                    : t('Quiz liés à ce continent')}
                </span>
                <strong>{totalCompletedSessions}</strong>
                <small>
                  {selectedContinent === 'world'
                    ? t('Tous les types de quiz')
                    : t('Questions enregistrées ou configuration ciblée dans cette zone')}
                </small>
              </article>
              <article className="statistics-card">
                <span>{t('Pays travaillés')}</span>
                <strong>
                  {playedRows.length} <small>/ {rows.length}</small>
                </strong>
                <small>{t('Au moins une réponse enregistrée')}</small>
              </article>
              <article className="statistics-card">
                <span>{t('Questions évaluées')}</span>
                <strong>{totalAnswered}</strong>
                <small>
                  {totalCorrect} {t('questions entièrement réussies')}
                </small>
              </article>
              <article className="statistics-card statistics-card-highlight">
                <span>{t('Réussite globale')}</span>
                <strong>{percent(overallRate)}</strong>
                <small>{t('Points obtenus selon les essais')}</small>
              </article>
              <article className="statistics-card statistics-card-highlight">
                <span>{t('Sans frontières')}</span>
                <strong>{percent(borderlessPrecisionRate)}</strong>
                <small>
                  {t('Précision moyenne des clics')} · {borderlessPrecision.samples} {t('clics')}
                </small>
              </article>
            </section>

            {showAdvancedStatistics && (
              <section
                className="statistics-mode-grid"
                aria-label={t('Résultats par type de quiz')}
              >
                {quizModes.map((mode) => {
                  const modeStats = Object.values(scopedCountryStats).reduce(
                    (sum, country) => ({
                      answered: sum.answered + country.byMode[mode].answered,
                      correct: sum.correct + country.byMode[mode].correct,
                      pointsEarned: sum.pointsEarned + country.byMode[mode].pointsEarned,
                      pointsPossible: sum.pointsPossible + country.byMode[mode].pointsPossible
                    }),
                    { answered: 0, correct: 0, pointsEarned: 0, pointsPossible: 0 }
                  )
                  const regionalSpecialEntries = regionalHistory.filter(
                    (entry) =>
                      entry.mode === mode && (mode === 'estimation' || mode === 'draw-borders')
                  )
                  const regionalSpecialBest = regionalSpecialEntries.reduce<number | null>(
                    (best, entry) =>
                      entry.total > 0 ? Math.max(best ?? 0, entry.score / entry.total) : best,
                    null
                  )
                  const isRegionalSpecialMode =
                    selectedContinent !== 'world' &&
                    (mode === 'estimation' || mode === 'draw-borders')
                  const modeSessionCount =
                    statisticsPeriod === 'global' && selectedContinent === 'world'
                      ? quizProgress[mode].completedSessions
                      : regionalSessionCounts[mode]
                  return (
                    <article className="statistics-mode-card" key={mode}>
                      <span>{t(modeLabels[mode])}</span>
                      <strong>
                        {isRegionalSpecialMode
                          ? percent(regionalSpecialBest)
                          : mode === 'estimation' || mode === 'draw-borders'
                            ? percent(
                                statisticsPeriod === 'global' && selectedContinent === 'world'
                                  ? quizProgress[mode].completedSessions
                                    ? quizProgress[mode].bestScore / 100
                                    : null
                                  : regionalSpecialBest
                              )
                            : percent(
                                modeStats.pointsPossible
                                  ? modeStats.pointsEarned / modeStats.pointsPossible
                                  : null
                              )}
                      </strong>
                      <small>
                        {isRegionalSpecialMode
                          ? regionalSpecialEntries.length
                            ? `${t('Meilleur score')} · ${modeSessionCount} ${t('parties')}`
                            : t('Aucun résultat attribuable à ce continent')
                          : mode === 'estimation' || mode === 'draw-borders'
                            ? `${t('Meilleur score')} · ${regionalSpecialEntries.length} ${t('parties')}`
                            : `${modeStats.correct} ${t('questions entièrement réussies sur')} ${modeStats.answered} · ${modeSessionCount} ${t('parties')}`}
                      </small>
                    </article>
                  )
                })}
              </section>
            )}

            <section
              className={`statistics-map-layout${showAdvancedStatistics ? '' : ' statistics-map-layout-basic'}`}
            >
              <div className="statistics-map-panel">
                <div className="statistics-section-heading">
                  <div>
                    <h2>{t('Réussite par pays')}</h2>
                    <p>{t('La carte montre les points acquis, en tenant compte des essais.')}</p>
                  </div>
                </div>
                <div className="statistics-map-canvas">
                  <WorldMap
                    showBorders
                    showLabels
                    globeMode={globeMode}
                    onToggleGlobeMode={onToggleGlobeMode}
                    countryAccuracyByAlpha2={scopedCountryStats}
                    quizBaseRegion={selectedContinent}
                    interactionResetKey={`statistics:${selectedContinent}`}
                    onCountrySelected={
                      showAdvancedStatistics
                        ? (sourceFeatureId) => {
                            const alpha2 = countryBySourceId.get(Number(sourceFeatureId))
                            if (alpha2) selectCountry(alpha2)
                          }
                        : undefined
                    }
                    onCountryDeselected={
                      showAdvancedStatistics ? () => setSelectedAlpha2(null) : undefined
                    }
                  />
                </div>
                <div
                  className="statistics-map-legend"
                  aria-label={t('Légende du taux de réussite')}
                >
                  <span>{t('Pas encore joué')}</span>
                  <i className="statistics-no-data-swatch" />
                  <span>0 %</span>
                  <i className="statistics-gradient-swatch" />
                  <span>100 %</span>
                </div>
              </div>

              {showAdvancedStatistics && (
                <aside className="statistics-country-panel" aria-live="polite">
                  {selectedCountry ? (
                    <>
                      <div className="section-label">{t('FICHE DE PROGRESSION')}</div>
                      <h2>{selectedCountry.name}</h2>
                      <div className="statistics-country-rate">
                        <strong>{percent(selectedCountry.rate)}</strong>
                        <span>
                          {selectedCountry.correct} {t('questions entièrement réussies sur')}{' '}
                          {selectedCountry.answered}
                        </span>
                        <small>
                          {formatPoints(selectedCountry.pointsEarned, language)} /{' '}
                          {formatPoints(selectedCountry.pointsPossible, language)} {t('points')}
                        </small>
                      </div>
                      <div className="statistics-country-modes">
                        {countryQuizModes.map((mode) => {
                          const modeStats = selectedStats?.byMode[mode]
                          const rate = modeStats?.pointsPossible
                            ? modeStats.pointsEarned / modeStats.pointsPossible
                            : null
                          return (
                            <div key={mode}>
                              <span>{t(modeLabels[mode])}</span>
                              <strong>{percent(rate)}</strong>
                              <small>
                                {modeStats?.correct ?? 0} / {modeStats?.answered ?? 0} ·{' '}
                                {formatPoints(modeStats?.pointsEarned ?? 0, language)} /{' '}
                                {formatPoints(modeStats?.pointsPossible ?? 0, language)}{' '}
                                {t('points')}
                              </small>
                            </div>
                          )
                        })}
                      </div>
                      {selectedStats && Object.keys(selectedStats.byAnswer).length > 0 && (
                        <div className="statistics-country-answers">
                          <h3>{t('Résultats par élément')}</h3>
                          {Object.entries(selectedStats.byAnswer).map(([id, answerStats]) => (
                            <div key={id}>
                              <span>{t(getAnswerDimensionLabel(id))}</span>
                              <strong>
                                {percent(
                                  answerStats.pointsPossible
                                    ? answerStats.pointsEarned / answerStats.pointsPossible
                                    : null
                                )}
                              </strong>
                              <small>
                                {answerStats.correct} / {answerStats.answered} ·{' '}
                                {formatPoints(answerStats.pointsEarned, language)} /{' '}
                                {formatPoints(answerStats.pointsPossible, language)} {t('points')}
                              </small>
                            </div>
                          ))}
                        </div>
                      )}
                      <button
                        className="quiz-start-button"
                        type="button"
                        onClick={() => onOpenCountryQuiz(selectedCountry.alpha2)}
                      >
                        {t('Lancer un quiz pays')}
                      </button>
                    </>
                  ) : (
                    <div className="statistics-empty-selection">
                      <div className="section-label">{t('FICHE DE PROGRESSION')}</div>
                      <h2>{t('Choisis un pays')}</h2>
                      <p>
                        {t(
                          'Clique sur un pays de la carte ou de la liste pour voir le détail de tes réponses.'
                        )}
                      </p>
                    </div>
                  )}
                </aside>
              )}
            </section>

            {showAdvancedStatistics && (
              <section className="statistics-ranking-grid">
                <CountryRanking
                  title="À retravailler"
                  rows={weakestCountries}
                  onSelect={selectCountry}
                />
                <CountryRanking
                  title="Bien maîtrisés"
                  rows={strongestCountries}
                  onSelect={selectCountry}
                />
              </section>
            )}

            {showAdvancedStatistics && (
              <section className="statistics-table-panel">
                <div className="statistics-section-heading">
                  <div>
                    <h2>{t('Tous les pays')}</h2>
                    <p>{t('Filtre et trie l’historique de tes réponses.')}</p>
                  </div>
                  <div className="statistics-table-filters">
                    <input
                      type="search"
                      aria-label={t('Chercher un pays dans les statistiques')}
                      placeholder={t('Chercher un pays')}
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                    />
                    <select
                      aria-label={t('Trier les pays')}
                      value={sort}
                      onChange={(event) => setSort(event.target.value as typeof sort)}
                    >
                      <option value="lowest">{t('Réussite la plus basse')}</option>
                      <option value="highest">{t('Réussite la plus haute')}</option>
                      <option value="name">{t('Ordre alphabétique')}</option>
                    </select>
                  </div>
                </div>
                <div className="statistics-table-scroll">
                  <table className="statistics-table">
                    <thead>
                      <tr>
                        <th>{t('Pays')}</th>
                        <th>{t('Continent')}</th>
                        <th>{t('Questions entièrement réussies')}</th>
                        <th>{t('Réussite')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRows.map((country) => (
                        <tr
                          key={country.alpha2}
                          className={country.alpha2 === selectedAlpha2 ? 'selected' : ''}
                        >
                          <td>
                            <button type="button" onClick={() => selectCountry(country.alpha2)}>
                              {country.name}
                            </button>
                          </td>
                          <td>{t(country.continent)}</td>
                          <td>
                            {country.correct} / {country.answered} ·{' '}
                            {formatPoints(country.pointsEarned, language)} /{' '}
                            {formatPoints(country.pointsPossible, language)}
                          </td>
                          <td>{percent(country.rate)}</td>
                        </tr>
                      ))}
                      {filteredRows.length === 0 && (
                        <tr>
                          <td colSpan={4}>{t('Aucun pays ne correspond à cette recherche.')}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        ) : page === 'radar' ? (
          <StatisticsRadarChart stats={scopedCountryStats} />
        ) : page === 'history' ? (
          <section className="quiz-history-page">
            <div className="statistics-section-heading">
              <div>
                <h2>{t('Historique des parties')}</h2>
                <p>{t('Retrouve les réglages et les scores de tes parties terminées.')}</p>
              </div>
            </div>
            {periodHistory.length ? (
              <div className="quiz-history-list">
                {[...periodHistory]
                  .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
                  .map((entry) => (
                    <article className="quiz-history-card" key={entry.id}>
                      <div className="quiz-history-card-heading">
                        <div>
                          <strong>{entry.presetName ?? t(modeLabels[entry.mode])}</strong>
                          <span>
                            {formatHistoryDate(entry.completedAt, language)} · {t(entry.region)}
                          </span>
                        </div>
                        <b>
                          {formatPoints(entry.score, language)} /{' '}
                          {formatPoints(entry.total, language)}
                        </b>
                      </div>
                      <div className="quiz-history-settings">
                        {entry.settings.map((setting, index) => (
                          <span key={`${entry.id}:${index}`}>{setting}</span>
                        ))}
                      </div>
                      <small>
                        {entry.questions.length} {t('questions enregistrées')}
                      </small>
                      {entry.timing && (
                        <div className="quiz-history-timing">
                          <strong>
                            {t(entry.timing.settings.mode === 'stopwatch' ? 'Chrono' : 'Minuteur')}{' '}
                            · {formatDuration(entry.timing.elapsedMilliseconds, language)}
                          </strong>
                          {entry.timing.settings.mode === 'countdown' && (
                            <span>
                              {t(
                                entry.timing.settings.scope === 'question'
                                  ? 'Par question'
                                  : 'Partie entière'
                              )}{' '}
                              · {entry.timing.settings.limitSeconds} s
                            </span>
                          )}
                          {entry.timing.remainingMilliseconds !== null && (
                            <span>
                              {t('Temps restant')} :{' '}
                              {formatDuration(entry.timing.remainingMilliseconds, language)}
                            </span>
                          )}
                          {(entry.timing.timedOutQuestions > 0 ||
                            entry.timing.notReachedQuestions > 0) && (
                            <span>
                              {entry.timing.timedOutQuestions} {t('questions expirées')} ·{' '}
                              {entry.timing.notReachedQuestions} {t('non atteintes')}
                            </span>
                          )}
                        </div>
                      )}
                    </article>
                  ))}
              </div>
            ) : (
              <div className="statistics-empty-selection">
                <h2>{t('Aucune partie enregistrée')}</h2>
                <p>
                  {t('Les parties terminées apparaîtront ici avec leurs réglages et leur score.')}
                </p>
              </div>
            )}
          </section>
        ) : page === 'simple' ? (
          <section className="quiz-history-page simple-quiz-statistics-page">
            <div className="statistics-section-heading">
              <div>
                <h2>{t('Statistiques du mode Simple')}</h2>
                <p>{t('Filtre les parties terminées selon leurs réglages.')}</p>
              </div>
            </div>
            <div className="simple-quiz-statistics-filters">
              <label>
                <span>{t('Catégorie')}</span>
                <select
                  aria-label={t('Filtrer par catégorie')}
                  value={simpleFilters.category}
                  onChange={(event) =>
                    setSimpleFilters((current) => ({
                      ...current,
                      category: event.target.value as SimpleQuizStatisticsFilters['category']
                    }))
                  }
                >
                  <option value="all">{t('Toutes les catégories')}</option>
                  {Object.entries(simpleCategoryLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {t(label)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>{t('Style de jeu')}</span>
                <select
                  aria-label={t('Filtrer par style de jeu')}
                  value={simpleFilters.playStyle}
                  onChange={(event) =>
                    setSimpleFilters((current) => ({
                      ...current,
                      playStyle: event.target.value as SimpleQuizStatisticsFilters['playStyle']
                    }))
                  }
                >
                  <option value="all">{t('Tous les styles')}</option>
                  {Object.entries(simplePlayStyleLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {t(label)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>{t('Zone')}</span>
                <select
                  aria-label={t('Filtrer par zone')}
                  value={simpleFilters.region}
                  onChange={(event) =>
                    setSimpleFilters((current) => ({
                      ...current,
                      region: event.target.value as SimpleQuizStatisticsFilters['region']
                    }))
                  }
                >
                  <option value="all">{t('Toutes les zones')}</option>
                  {quizRegions.map((region) => (
                    <option key={region.id} value={region.id}>
                      {t(region.label)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>{t('Difficulté')}</span>
                <select
                  aria-label={t('Filtrer par difficulté')}
                  value={simpleFilters.difficulty}
                  onChange={(event) =>
                    setSimpleFilters((current) => ({
                      ...current,
                      difficulty: event.target.value as SimpleQuizStatisticsFilters['difficulty']
                    }))
                  }
                >
                  <option value="all">{t('Toutes les difficultés')}</option>
                  {Object.entries(simpleDifficultyLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {t(label)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>{t('Portée')}</span>
                <select
                  aria-label={t('Filtrer par portée territoriale')}
                  value={simpleFilters.territoryScope}
                  onChange={(event) =>
                    setSimpleFilters((current) => ({
                      ...current,
                      territoryScope: event.target
                        .value as SimpleQuizStatisticsFilters['territoryScope']
                    }))
                  }
                >
                  <option value="all">{t('Toutes les portées')}</option>
                  <option value="countries">{t('Pays seuls')}</option>
                  <option value="with-territories">{t('Pays et territoires')}</option>
                </select>
              </label>
            </div>

            <section className="statistics-summary simple-quiz-statistics-summary">
              <article className="statistics-card">
                <span>{t('Parties jouées')}</span>
                <strong>{simpleStatistics.completedGames}</strong>
              </article>
              <article className="statistics-card">
                <span>{t('Score moyen')}</span>
                <strong>
                  {percent(
                    simpleStatistics.averageScorePercent === null
                      ? null
                      : simpleStatistics.averageScorePercent / 100
                  )}
                </strong>
              </article>
              <article className="statistics-card">
                <span>{t('Meilleur score')}</span>
                <strong>
                  {percent(
                    simpleStatistics.bestScorePercent === null
                      ? null
                      : simpleStatistics.bestScorePercent / 100
                  )}
                </strong>
              </article>
              <article className="statistics-card statistics-card-highlight">
                <span>{t('Dernier score')}</span>
                <strong>
                  {percent(
                    simpleStatistics.latestScorePercent === null
                      ? null
                      : simpleStatistics.latestScorePercent / 100
                  )}
                </strong>
              </article>
            </section>

            <div className="statistics-section-heading simple-quiz-statistics-history-heading">
              <div>
                <h2>{t('Historique des parties')}</h2>
                <p>{t('Les filtres s’appliquent aux statistiques et à cet historique.')}</p>
              </div>
            </div>
            {simpleStatistics.entries.length ? (
              <div className="quiz-history-list">
                {simpleStatistics.entries.map((entry) => {
                  const settings = entry.simple!
                  const regionLabel =
                    quizRegions.find((region) => region.id === settings.region)?.label ??
                    'Monde entier'
                  return (
                    <article className="quiz-history-card simple-quiz-history-card" key={entry.id}>
                      <div className="quiz-history-card-heading">
                        <div>
                          <strong>{t(simpleCategoryLabels[settings.category])}</strong>
                          <span>{formatHistoryDate(entry.completedAt, language)}</span>
                        </div>
                        <b>
                          {formatPoints(entry.score, language)} /{' '}
                          {formatPoints(entry.total, language)}
                        </b>
                      </div>
                      <div className="quiz-history-settings">
                        <span>{t(simplePlayStyleLabels[settings.playStyle])}</span>
                        <span>{t(regionLabel)}</span>
                        <span>{t(simpleDifficultyLabels[settings.difficulty])}</span>
                        {settings.playStyle === 'choices' && (
                          <span>
                            {settings.choiceCount} {t('propositions')} ·{' '}
                            {t(settings.showChoicesAtStart ? 'Dès le départ' : 'À la demande')}
                          </span>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            ) : (
              <div className="statistics-empty-selection">
                <h2>{t('Aucune partie ne correspond aux filtres')}</h2>
                <p>{t('Termine une partie Simple pour la retrouver ici.')}</p>
              </div>
            )}
          </section>
        ) : page === 'preset' ? (
          <section className="quiz-history-page quiz-preset-history-page">
            <div className="statistics-section-heading">
              <div>
                <h2>{t('Évolution par preset')}</h2>
                <p>{t('Compare tes scores successifs sur un même quiz.')}</p>
              </div>
              <select
                aria-label={t('Choisir un preset à analyser')}
                value={activePresetKey}
                onChange={(event) => setSelectedPresetKey(event.target.value)}
                disabled={!presetChoices.length}
              >
                {presetChoices.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
              {presetTimingChoices.length > 1 && (
                <select
                  aria-label={t('Choisir une configuration chronométrée')}
                  value={activePresetTimingKey}
                  onChange={(event) => setSelectedPresetTimingKey(event.target.value)}
                >
                  {presetTimingChoices.map((choice) => (
                    <option key={choice.key} value={choice.key}>
                      {choice.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {presetHistory.length ? (
              <>
                <div className="statistics-summary quiz-preset-summary">
                  <article className="statistics-card">
                    <span>{t('Parties jouées')}</span>
                    <strong>{presetHistory.length}</strong>
                  </article>
                  <article className="statistics-card">
                    <span>{t('Moyenne')}</span>
                    <strong>{percent(presetAverage === null ? null : presetAverage / 100)}</strong>
                  </article>
                  <article className="statistics-card">
                    <span>{t('Meilleur score')}</span>
                    <strong>{percent(presetBest === null ? null : presetBest / 100)}</strong>
                  </article>
                  <article className="statistics-card statistics-card-highlight">
                    <span>{t('Dernier score')}</span>
                    <strong>{percent(presetLatest === null ? null : presetLatest / 100)}</strong>
                  </article>
                </div>
                <div className="quiz-preset-chart-panel">
                  <h3>{t('Progression des scores')}</h3>
                  <svg
                    viewBox="0 0 600 210"
                    role="img"
                    aria-label={t('Graphique de progression des scores')}
                  >
                    <path d="M42 15V180H580" className="quiz-preset-chart-axis" />
                    {[0, 25, 50, 75, 100].map((tick) => {
                      const y = 180 - tick * 1.55
                      return (
                        <g key={tick}>
                          <path d={`M42 ${y}H580`} className="quiz-preset-chart-gridline" />
                          <text x="34" y={y + 4}>
                            {tick}
                          </text>
                        </g>
                      )
                    })}
                    {presetPercentages.length > 0 && (
                      <>
                        <polyline
                          className="quiz-preset-chart-line"
                          points={presetPercentages
                            .map((value, index) => {
                              const x =
                                presetPercentages.length === 1
                                  ? 310
                                  : 52 + index * (516 / (presetPercentages.length - 1))
                              const y = 180 - Math.max(0, Math.min(100, value)) * 1.55
                              return `${x},${y}`
                            })
                            .join(' ')}
                        />
                        {presetPercentages.map((value, index) => {
                          const x =
                            presetPercentages.length === 1
                              ? 310
                              : 52 + index * (516 / (presetPercentages.length - 1))
                          const y = 180 - Math.max(0, Math.min(100, value)) * 1.55
                          return (
                            <circle
                              key={`${index}:${value}`}
                              cx={x}
                              cy={y}
                              r="4"
                              className="quiz-preset-chart-point"
                            >
                              <title>{`${index + 1} · ${Math.round(value)} %`}</title>
                            </circle>
                          )
                        })}
                      </>
                    )}
                  </svg>
                </div>
                {timedPresetHistory.length > 0 && (
                  <section className="quiz-preset-time-section">
                    <label className="quiz-preset-time-toggle">
                      <input
                        type="checkbox"
                        checked={showPresetTimeChart}
                        onChange={(event) => setShowPresetTimeChart(event.target.checked)}
                      />
                      <span>{t('Afficher l’évolution du temps')}</span>
                    </label>
                    {showPresetTimeChart && presetTimeHistory.length > 0 && (
                      <div className="quiz-preset-chart-panel">
                        <h3>{t('Évolution du temps')}</h3>
                        <svg
                          viewBox="0 0 600 210"
                          role="img"
                          aria-label={t('Graphique de progression du temps')}
                        >
                          <path d="M42 15V180H580" className="quiz-preset-chart-axis" />
                          {presetTimeHistory.length > 1 && (
                            <polyline
                              className="quiz-preset-time-chart-line"
                              points={presetTimeHistory
                                .map((entry, index) => {
                                  const x = 52 + index * (516 / (presetTimeHistory.length - 1))
                                  const values = presetTimeHistory.map(
                                    (item) => item.timing?.elapsedMilliseconds ?? 0
                                  )
                                  const max = Math.max(1, ...values)
                                  const y = 180 - (entry.timing!.elapsedMilliseconds / max) * 155
                                  return `${x},${y}`
                                })
                                .join(' ')}
                            />
                          )}
                          {presetTimeHistory.map((entry, index) => {
                            const values = presetTimeHistory.map(
                              (item) => item.timing?.elapsedMilliseconds ?? 0
                            )
                            const max = Math.max(1, ...values)
                            const x =
                              presetTimeHistory.length === 1
                                ? 310
                                : 52 + index * (516 / (presetTimeHistory.length - 1))
                            const y = 180 - (entry.timing!.elapsedMilliseconds / max) * 155
                            return (
                              <circle
                                key={entry.id}
                                cx={x}
                                cy={y}
                                r="4"
                                className="quiz-preset-time-chart-point"
                              >
                                <title>
                                  {`${formatDuration(entry.timing!.elapsedMilliseconds, language)} · ${entry.timing!.timedOutQuestions + entry.timing!.notReachedQuestions} ${t('questions non terminées')}`}
                                </title>
                              </circle>
                            )
                          })}
                        </svg>
                        <div className="quiz-preset-time-records">
                          <span>
                            {t('Parties chronométrées')} : {presetTimeHistory.length}
                          </span>
                          <span>
                            {t('Meilleur temps complet')} :{' '}
                            {(() => {
                              const eligible = presetTimeHistory.filter(
                                (entry) =>
                                  !entry.timing?.expired &&
                                  (entry.timing?.timedOutQuestions ?? 0) === 0 &&
                                  (entry.timing?.notReachedQuestions ?? 0) === 0
                              )
                              const best = Math.min(
                                ...eligible.map(
                                  (entry) =>
                                    entry.timing?.elapsedMilliseconds ?? Number.POSITIVE_INFINITY
                                )
                              )
                              return Number.isFinite(best) ? formatDuration(best, language) : '—'
                            })()}
                          </span>
                        </div>
                      </div>
                    )}
                  </section>
                )}
                <div className="quiz-history-list">
                  {[...presetHistory].reverse().map((entry) => (
                    <article className="quiz-history-card" key={entry.id}>
                      <div className="quiz-history-card-heading">
                        <div>
                          <strong>{formatHistoryDate(entry.completedAt, language)}</strong>
                          <span>{t(entry.region)}</span>
                        </div>
                        <b>
                          {formatPoints(entry.score, language)} /{' '}
                          {formatPoints(entry.total, language)}
                        </b>
                      </div>
                      <div className="quiz-history-settings">
                        {entry.settings.map((setting, index) => (
                          <span key={`${entry.id}:${index}`}>{setting}</span>
                        ))}
                      </div>
                      {entry.timing && (
                        <div className="quiz-history-timing">
                          <strong>
                            {t(entry.timing.settings.mode === 'stopwatch' ? 'Chrono' : 'Minuteur')}{' '}
                            · {formatDuration(entry.timing.elapsedMilliseconds, language)}
                          </strong>
                          {entry.timing.settings.mode === 'countdown' && (
                            <span>
                              {t(
                                entry.timing.settings.scope === 'question'
                                  ? 'Par question'
                                  : 'Partie entière'
                              )}{' '}
                              · {entry.timing.settings.limitSeconds} s
                            </span>
                          )}
                          {entry.timing.remainingMilliseconds !== null && (
                            <span>
                              {t('Temps restant')} :{' '}
                              {formatDuration(entry.timing.remainingMilliseconds, language)}
                            </span>
                          )}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <div className="statistics-empty-selection">
                <h2>
                  {presetChoices.length
                    ? t('Aucune partie pour ce preset')
                    : t('Aucun preset enregistré')}
                </h2>
                <p>
                  {t(
                    'Les scores apparaîtront ici après une partie lancée avec un preset sauvegardé.'
                  )}
                </p>
              </div>
            )}
          </section>
        ) : page === 'rewards' ? (
          <QuizRewardsPanel history={quizHistory} />
        ) : (
          <section className="quiz-history-page quiz-best-times-page">
            <div className="statistics-section-heading">
              <div>
                <h2>{t('Meilleurs temps')}</h2>
                <p>{t('Compare uniquement des parties jouées avec la même configuration.')}</p>
              </div>
            </div>
            <div className="quiz-best-time-filters">
              <label>
                <span>{t('Mode de temps')}</span>
                <select
                  value={bestTimeMode}
                  onChange={(event) => {
                    setBestTimeMode(event.target.value as typeof bestTimeMode)
                    setBestTimeConfiguration('all')
                  }}
                >
                  <option value="all">{t('Tous')}</option>
                  <option value="stopwatch">{t('Chrono')}</option>
                  <option value="countdown">{t('Minuteur')}</option>
                </select>
              </label>
              <label>
                <span>{t('Preset')}</span>
                <select
                  value={bestTimePreset}
                  onChange={(event) => {
                    setBestTimePreset(event.target.value)
                    setBestTimeConfiguration('all')
                  }}
                >
                  <option value="all">{t('Tous les presets')}</option>
                  {presetChoices.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>{t('Configuration exacte')}</span>
                <select
                  value={effectiveBestTimeConfiguration}
                  onChange={(event) => setBestTimeConfiguration(event.target.value)}
                  disabled={!bestTimeConfigChoices.length}
                >
                  {bestTimeConfigChoices.length ? (
                    bestTimeConfigChoices.map((choice) => (
                      <option key={choice.key} value={choice.key}>
                        {choice.label}
                      </option>
                    ))
                  ) : (
                    <option value="all">{t('Aucune configuration chronométrée')}</option>
                  )}
                </select>
              </label>
            </div>
            {bestTimeRows.length ? (
              <div className="quiz-history-list">
                {bestTimeRows.map((entry, index) => (
                  <article className="quiz-history-card quiz-best-time-card" key={entry.id}>
                    <div className="quiz-history-card-heading">
                      <div>
                        <strong>
                          #{index + 1} ·{' '}
                          {formatDuration(entry.timing!.elapsedMilliseconds, language)}
                        </strong>
                        <span>
                          {entry.presetName ?? t(modeLabels[entry.mode])} ·{' '}
                          {formatHistoryDate(entry.completedAt, language)}
                        </span>
                      </div>
                      <b>
                        {formatPoints(entry.score, language)} /{' '}
                        {formatPoints(entry.total, language)}
                      </b>
                    </div>
                    <div className="quiz-history-settings">
                      <span>
                        {t(entry.timing!.settings.mode === 'stopwatch' ? 'Chrono' : 'Minuteur')}
                      </span>
                      {entry.settings.map((setting, settingIndex) => (
                        <span key={`${entry.id}:${settingIndex}`}>{setting}</span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="statistics-empty-selection">
                <h2>
                  {t(
                    timedHistory.length
                      ? 'Aucun temps complet pour cette configuration'
                      : 'Aucun temps enregistré'
                  )}
                </h2>
                <p>
                  {t(
                    timedHistory.length
                      ? 'Les parties interrompues ou expirées restent dans l’historique, mais ne sont pas classées parmi les meilleurs temps.'
                      : 'Les parties chronométrées terminées apparaîtront ici.'
                  )}
                </p>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  )
}

function formatPoints(points: number, language: AppLanguage): string {
  return new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(points)
}

function getAnswerDimensionLabel(id: string): string {
  const labels: Record<string, string> = {
    countryOnMap: 'Territoire sur la carte',
    countryName: 'Nom du pays',
    capital: 'Capitale',
    flag: 'Drapeau',
    'knowledge:capital': 'Quiz pays · Capitale',
    'knowledge:continent': 'Quiz pays · Référence géographique',
    'knowledge:city': 'Quiz pays · Ville',
    'knowledge:largest-city': 'Quiz pays · Grande ville',
    'knowledge:mountain': 'Quiz pays · Montagne',
    'knowledge:currency': 'Quiz pays · Devise',
    'knowledge:language': 'Quiz pays · Langue officielle',
    'knowledge:alphabet': 'Quiz pays · Alphabet et écriture',
    'knowledge:web-domain': 'Quiz pays · Domaine web'
  }
  return labels[id] ?? id
}

function CountryRanking({
  title,
  rows,
  onSelect
}: {
  title: string
  rows: CountryRow[]
  onSelect: (alpha2: string) => void
}): React.JSX.Element {
  const { t } = useLanguage()
  return (
    <section className="statistics-ranking-panel">
      <h2>{t(title)}</h2>
      {rows.length ? (
        rows.map((country) => (
          <button type="button" key={country.alpha2} onClick={() => onSelect(country.alpha2)}>
            <span>{country.name}</span>
            <span>
              {percent(country.rate)}{' '}
              <small>
                ({country.correct}/{country.answered})
              </small>
            </span>
          </button>
        ))
      ) : (
        <p>{t('Les résultats apparaîtront après quelques questions.')}</p>
      )}
    </section>
  )
}
