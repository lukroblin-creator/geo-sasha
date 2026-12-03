import { useState } from 'react'
import { useLanguage } from '../data/i18n'
import {
  calculateStatisticsRadarScores,
  createClosedStatisticsRadarCurve,
  createPartialStatisticsRadarCurveSegments,
  getStatisticsRadarReliabilityColor,
  statisticsRadarDimensions
} from '../data/quiz/statisticsRadar'
import type { CountryQuizStatsByAlpha2 } from '../data/quiz/countryQuizStats'

type StatisticsRadarChartProps = { stats: CountryQuizStatsByAlpha2 }

const defaultDimensions = ['territory', 'capital', 'flag', 'mountain', 'river', 'marine']
const center = 190
const radius = 126

export function StatisticsRadarChart({ stats }: StatisticsRadarChartProps): React.JSX.Element {
  const { t, language } = useLanguage()
  const [dimensionIds, setDimensionIds] = useState(defaultDimensions)
  const [addMenuOpen, setAddMenuOpen] = useState(false)
  const dimensions = dimensionIds
    .map((id) => statisticsRadarDimensions.find((dimension) => dimension.id === id))
    .filter((dimension): dimension is (typeof statisticsRadarDimensions)[number] =>
      Boolean(dimension)
    )
  const scores = calculateStatisticsRadarScores(stats, dimensions)
  const angleFor = (index: number): number => -Math.PI / 2 + (index * Math.PI * 2) / scores.length
  const pointFor = (index: number, rate: number): string => {
    const angle = angleFor(index)
    return `${center + Math.cos(angle) * radius * rate},${center + Math.sin(angle) * radius * rate}`
  }
  const addableDimensions = statisticsRadarDimensions.filter(({ id }) => !dimensionIds.includes(id))
  const scorePoints = scores.map((score, index) => {
    if (score.rate === null) return null
    const angle = angleFor(index)
    return {
      x: center + Math.cos(angle) * radius * score.rate,
      y: center + Math.sin(angle) * radius * score.rate
    }
  })
  const curve =
    scorePoints.length === scores.length && scorePoints.every((point) => point !== null)
      ? createClosedStatisticsRadarCurve(
          scorePoints.filter((point): point is NonNullable<typeof point> => point !== null)
        )
      : null
  const curveSegments = curve?.segments ?? createPartialStatisticsRadarCurveSegments(scorePoints)

  return (
    <section className="statistics-radar-panel" aria-label={t('Réussite par élément')}>
      <header>
        <div>
          <h2>{t('Réussite par élément')}</h2>
          <p>{t('Score global par catégorie, calculé sur les points obtenus.')}</p>
        </div>
        <div
          className="statistics-radar-legend"
          aria-label={t('Fiabilité selon le nombre de réponses')}
        >
          <span>{t('Peu de réponses')}</span>
          <span className="statistics-radar-legend-gradient" aria-hidden="true" />
          <span>{t('Beaucoup de réponses')}</span>
        </div>
      </header>
      <div className="statistics-radar-layout">
        <div className="statistics-radar-visual">
          <svg viewBox="0 0 380 380" role="img" aria-label={t('Toile de réussite par catégorie')}>
            <defs>
              {curveSegments.map((segment) => (
                <linearGradient
                  key={segment.fromIndex}
                  id={`statistics-radar-edge-${segment.fromIndex}`}
                  gradientUnits="userSpaceOnUse"
                  colorInterpolation="sRGB"
                  x1={segment.start.x}
                  y1={segment.start.y}
                  x2={segment.end.x}
                  y2={segment.end.y}
                >
                  <stop
                    offset="0%"
                    stopColor={getStatisticsRadarReliabilityColor(
                      scores[segment.fromIndex]!.answered
                    )}
                  />
                  <stop
                    offset="100%"
                    stopColor={getStatisticsRadarReliabilityColor(
                      scores[segment.toIndex]!.answered
                    )}
                  />
                </linearGradient>
              ))}
            </defs>
            {[0.25, 0.5, 0.75, 1].map((level) => (
              <polygon
                key={level}
                className="statistics-radar-grid"
                points={scores.map((_, index) => pointFor(index, level)).join(' ')}
              />
            ))}
            {scores.map((score, index) => {
              const outer = pointFor(index, 1).split(',').map(Number)
              const inner = pointFor(index, score.rate ?? 0)
                .split(',')
                .map(Number)
              const labelPoint = pointFor(index, 1.18).split(',').map(Number)
              return (
                <g key={score.id}>
                  <line
                    className="statistics-radar-axis"
                    x1={center}
                    y1={center}
                    x2={outer[0]}
                    y2={outer[1]}
                    style={{ stroke: getStatisticsRadarReliabilityColor(score.answered) }}
                  />
                  {score.rate !== null && (
                    <circle
                      className="statistics-radar-point"
                      cx={inner[0]}
                      cy={inner[1]}
                      r="4"
                      style={{ fill: getStatisticsRadarReliabilityColor(score.answered) }}
                    />
                  )}
                  <text
                    className="statistics-radar-label"
                    x={labelPoint[0]}
                    y={labelPoint[1]}
                    textAnchor={
                      labelPoint[0] < center - 8
                        ? 'end'
                        : labelPoint[0] > center + 8
                          ? 'start'
                          : 'middle'
                    }
                  >
                    {t(score.label)}
                  </text>
                </g>
              )
            })}
            {curve && <path className="statistics-radar-area" d={curve.path} />}
            {curveSegments.map((segment) => (
              <path
                key={`${scores[segment.fromIndex]!.id}:${scores[segment.toIndex]!.id}`}
                className="statistics-radar-score-line"
                d={segment.path}
                style={{ stroke: `url(#statistics-radar-edge-${segment.fromIndex})` }}
              />
            ))}
          </svg>
          <div className="statistics-radar-tools">
            <button
              className="statistics-radar-add"
              type="button"
              aria-expanded={addMenuOpen}
              onClick={() => setAddMenuOpen((open) => !open)}
            >
              + {t('Ajouter un élément')}
            </button>
            {addMenuOpen && (
              <div className="statistics-radar-add-menu" role="menu">
                {addableDimensions.length ? (
                  addableDimensions.map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setDimensionIds((current) => [...current, id])
                        setAddMenuOpen(false)
                      }}
                    >
                      {t(label)}
                    </button>
                  ))
                ) : (
                  <span>{t('Toutes les catégories sont affichées.')}</span>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="statistics-radar-scores">
          {scores.map((score) => (
            <article key={score.id}>
              <span className="statistics-radar-score-label">
                <i
                  aria-hidden="true"
                  style={{ backgroundColor: getStatisticsRadarReliabilityColor(score.answered) }}
                />
                {t(score.label)}
              </span>
              <strong>{score.rate === null ? 'ND' : `${Math.round(score.rate * 100)} %`}</strong>
              <small>
                {score.rate === null
                  ? t('Aucune question enregistrée')
                  : `${score.pointsEarned.toLocaleString(language)} / ${score.pointsPossible.toLocaleString(language)} ${t('points')} · ${score.answered.toLocaleString(language)} ${t('réponses')}`}
              </small>
              <button
                type="button"
                aria-label={`${t('Retirer')} ${t(score.label)}`}
                onClick={() =>
                  setDimensionIds((current) => current.filter((id) => id !== score.id))
                }
              >
                ×
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
