import { useEffect, useMemo, useState } from 'react'
import type { QuizAchievementProgress } from '../data/quiz/quizRewards'
import { calculateQuizAchievements, quizAchievementTierColors } from '../data/quiz/quizRewards'
import { loadAntimatterChallengeActivity } from '../data/quiz/antimatterChallenge'
import type { QuizHistoryEntry } from '../data/quiz/quizHistory'
import { useLanguage } from '../data/i18n'

function AchievementLine({
  achievement,
  animate = false,
  hint,
  onHover
}: {
  achievement: QuizAchievementProgress
  animate?: boolean
  hint: string
  onHover?: (value: string | null) => void
}): React.JSX.Element {
  const { t } = useLanguage()
  const percent =
    achievement.target > 0 ? Math.round((achievement.current / achievement.target) * 100) : 0
  return (
    <article
      className={`quiz-achievement-spotlight-item${animate ? ' is-celebrating' : ''}`}
      data-tier={achievement.tier}
      style={
        {
          '--achievement-tier-color': quizAchievementTierColors[achievement.tier]
        } as React.CSSProperties
      }
      key={achievement.id}
      tabIndex={0}
      title={hint}
      onMouseEnter={() => onHover?.(hint)}
      onMouseLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(hint)}
      onBlur={() => onHover?.(null)}
    >
      <div className="quiz-achievement-spotlight-copy">
        <span aria-hidden="true">{achievement.unlocked ? '✦' : '◇'}</span>
        <strong>{t(achievement.titleKey)}</strong>
        {achievement.scopeLabel && <strong>{t(achievement.scopeLabel)}</strong>}
        <small>
          {achievement.unlocked
            ? t('Succès débloqué')
            : `${achievement.current} / ${achievement.target}`}
        </small>
      </div>
      <div
        className="quiz-achievement-spotlight-track"
        role="progressbar"
        aria-label={t(achievement.titleKey)}
        aria-valuemin={0}
        aria-valuemax={achievement.target}
        aria-valuenow={achievement.current}
      >
        <span
          key={`${achievement.id}-${animate ? 'celebrate' : percent}`}
          style={{ '--achievement-progress': `${percent}%` } as React.CSSProperties}
        />
      </div>
    </article>
  )
}

function getAchievementHint(
  achievement: QuizAchievementProgress,
  t: (value: string) => string
): string {
  const mode = (() => {
    switch (achievement.id) {
      case 'first-simple':
        return t('Mode Simple')
      case 'first-flags':
      case 'flags-continent':
      case 'flags-world':
        return `${t('Quizz monde')} · ${t('Drapeaux')}`
      case 'first-capitals':
      case 'capitals-continent':
      case 'capitals-world':
        return `${t('Quizz monde')} · ${t('Capitales')}`
      case 'first-map-answer':
      case 'map-continent':
      case 'map-world':
        return `${t('Quizz monde')} · ${t('Réponse sur la carte')}`
      case 'first-flag-answer':
        return `${t('Quizz monde')} · ${t('Réponse drapeau')}`
      case 'first-capital-answer':
        return `${t('Quizz monde')} · ${t('Réponse capitale')}`
      case 'three-clue-types':
        return `${t('Quizz monde')} · ${t('Varier les indices')}`
      case 'three-answer-types':
        return `${t('Quizz monde')} · ${t('Varier les réponses')}`
      case 'try-estimation':
        return `${t('Quizz monde')} · ${t('Mode Estimation')}`
      case 'try-draw-borders':
        return `${t('Quizz monde')} · ${t('Dessine les frontières')}`
      case 'study-country':
        return t('Quiz pays')
      case 'quick-and-accurate':
        return t('Quiz chronométré')
      case 'antimatter':
        return t('Tous les parcours et modes')
      case 'first-game':
      case 'ten-games':
        return t('Tous les modes de quiz')
      case 'precision':
      case 'clean-streak':
      case 'long-quiz':
      case 'personal-best':
        return t('Tous les quiz')
      default:
        if (achievement.id.startsWith('flags-continent-'))
          return `${t('Quizz monde')} · ${t('Drapeaux')}`
        if (achievement.id.startsWith('capitals-continent-'))
          return `${t('Quizz monde')} · ${t('Capitales')}`
        if (achievement.id.startsWith('map-continent-'))
          return `${t('Quizz monde')} · ${t('Réponse sur la carte')}`
        return t('Quizz monde')
    }
  })()
  return `${mode} — ${t(achievement.descriptionKey)}`
}

export function QuizAchievementSpotlight({
  history,
  newlyUnlocked
}: {
  history: readonly QuizHistoryEntry[]
  newlyUnlocked: readonly QuizAchievementProgress[]
}): React.JSX.Element {
  const { t } = useLanguage()
  const activity = loadAntimatterChallengeActivity()
  const achievements = useMemo(
    () => calculateQuizAchievements(history, activity),
    [history, activity]
  )
  const [hoveredHint, setHoveredHint] = useState<string | null>(null)
  const [celebrationState, setCelebrationState] = useState<{
    key: string
    index: number | null
  }>({ key: '', index: null })
  const celebrationKey = newlyUnlocked
    .map(({ id, unlockedAt }) => `${id}:${unlockedAt ?? ''}`)
    .join('|')
  const celebrationIndex = !celebrationKey
    ? null
    : celebrationState.key === celebrationKey
      ? celebrationState.index
      : 0

  useEffect(() => {
    if (celebrationIndex === null) return
    const timer = window.setTimeout(() => {
      setCelebrationState((current) => {
        const index = current.key === celebrationKey ? current.index : celebrationIndex
        if (index === null || index >= newlyUnlocked.length - 1) {
          return { key: celebrationKey, index: null }
        }
        return { key: celebrationKey, index: index + 1 }
      })
    }, 4000)
    return () => window.clearTimeout(timer)
  }, [celebrationIndex, celebrationKey, newlyUnlocked.length])

  const celebrating = celebrationIndex === null ? null : newlyUnlocked[celebrationIndex]
  const inProgress = achievements
    .filter(({ unlocked }) => !unlocked)
    .sort((a, b) => b.current / b.target - a.current / a.target)
  const handleWheel = (event: React.WheelEvent<HTMLElement>): void => {
    const carousel = event.currentTarget
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      event.preventDefault()
      carousel.scrollLeft += event.deltaY
    }
  }
  return (
    <section
      className={`quiz-achievement-spotlight${celebrating ? ' is-celebrating' : ''}`}
      aria-label={t(celebrating ? 'Nouveau succès' : 'Succès bientôt obtenus')}
      aria-live={celebrating ? 'polite' : 'off'}
    >
      {celebrating ? (
        <AchievementLine
          achievement={celebrating}
          animate
          hint={getAchievementHint(celebrating, t)}
          onHover={setHoveredHint}
        />
      ) : (
        <div
          className="quiz-achievement-spotlight-carousel"
          onWheel={handleWheel}
          aria-label={t('Prochains succès')}
        >
          {inProgress.map((achievement) => (
            <AchievementLine
              key={achievement.id}
              achievement={achievement}
              hint={getAchievementHint(achievement, t)}
              onHover={setHoveredHint}
            />
          ))}
        </div>
      )}
      {hoveredHint && <div className="quiz-achievement-tooltip">{hoveredHint}</div>}
    </section>
  )
}

export function QuizAchievementWins({
  achievements
}: {
  achievements: readonly QuizAchievementProgress[]
}): React.JSX.Element | null {
  const { t } = useLanguage()
  if (!achievements.length) return null
  return (
    <section className="quiz-achievement-wins" aria-label={t('Succès débloqués cette partie')}>
      <h3>
        <span aria-hidden="true">✦</span> {t('Succès débloqués cette partie')}
      </h3>
      <div>
        {achievements.map((achievement) => (
          <article
            key={achievement.id}
            data-tier={achievement.tier}
            style={
              {
                '--achievement-tier-color': quizAchievementTierColors[achievement.tier]
              } as React.CSSProperties
            }
          >
            <strong>{t(achievement.titleKey)}</strong>
            {achievement.scopeLabel && <strong>{t(achievement.scopeLabel)}</strong>}
            <p>{t(achievement.descriptionKey)}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
