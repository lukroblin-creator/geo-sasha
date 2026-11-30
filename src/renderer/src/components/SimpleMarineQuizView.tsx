import { useMemo, useRef, useState } from 'react'
import WorldMap from './WorldMapLoader'
import { AppModeSwitcher, type AppPrimaryMode } from './AppModeSwitcher'
import { useLanguage } from '../data/i18n'
import { shuffleItems } from '../data/quiz/useQuizSession'
import type { SimpleQuizPlayStyle } from '../data/quiz/simpleQuiz'
import type { SimpleMarineQuizQuestion } from '../data/quiz/simpleMarineQuiz'
import { QuizScoreHighlight } from './QuizScoreHighlight'
import { QuizAchievementWins } from './QuizAchievementCelebration'
import type { QuizAchievementProgress } from '../data/quiz/quizRewards'
import type { QuizHistoryEntry } from '../data/quiz/quizHistory'
import { QuizAchievementSpotlight } from './QuizAchievementCelebration'

type SimpleMarineQuizViewProps = {
  questions: SimpleMarineQuizQuestion[]
  playStyle: SimpleQuizPlayStyle
  choiceCount: number
  showChoicesAtStart: boolean
  globeMode: boolean
  onToggleGlobeMode: () => void
  onModeChange: (mode: AppPrimaryMode) => void
  onOpenStatistics: () => void
  onStop: () => void
  onSwitchToCurious: () => void
  onCompleted: (score: number, total: number) => void
  earnedAchievements?: readonly QuizAchievementProgress[]
  history: readonly QuizHistoryEntry[]
}

export function SimpleMarineQuizView({
  questions,
  playStyle,
  choiceCount,
  showChoicesAtStart,
  globeMode,
  onToggleGlobeMode,
  onModeChange,
  onOpenStatistics,
  onStop,
  onSwitchToCurious,
  onCompleted,
  earnedAchievements = [],
  history
}: SimpleMarineQuizViewProps): React.JSX.Element {
  const { language, t } = useLanguage()
  const randomizedQuestions = useMemo(() => shuffleItems(questions), [questions])
  const [questionIndex, setQuestionIndex] = useState(0)
  const [attempts, setAttempts] = useState(0)
  const [score, setScore] = useState(0)
  const [settled, setSettled] = useState(false)
  const [recentCorrectQuestion, setRecentCorrectQuestion] =
    useState<SimpleMarineQuizQuestion | null>(null)
  const [choicesVisible, setChoicesVisible] = useState(showChoicesAtStart)
  const [feedback, setFeedback] = useState('')
  const [eliminatedIds, setEliminatedIds] = useState<string[]>([])
  const completionRecorded = useRef(false)
  const question = randomizedQuestions[questionIndex]
  const completed = questionIndex >= randomizedQuestions.length
  const marineChoices = useMemo(() => {
    if (!question || playStyle !== 'choices') return []
    const distractors = shuffleItems(randomizedQuestions.filter((item) => item.id !== question.id))
    return shuffleItems([question, ...distractors.slice(0, Math.max(0, choiceCount - 1))])
  }, [choiceCount, playStyle, question, randomizedQuestions])

  const answer = (marineId: string | null): void => {
    if (!question || settled) return
    if (marineId !== question.id) {
      setAttempts((current) => current + 1)
      setFeedback(
        marineId
          ? t('Cette étendue d’eau ne correspond pas. Réessaie.')
          : t('Clique dans une mer ou un océan sur la carte.')
      )
      return
    }
    const earnedPoints = attempts === 0 ? 1 : Math.max(0.1, 1 / (attempts + 1))
    const nextScore = score + earnedPoints
    setScore(nextScore)
    if (playStyle === 'eliminate') {
      setEliminatedIds((current) =>
        current.includes(question.id) ? current : [...current, question.id]
      )
    }
    advance(nextScore, true)
  }

  const advance = (completedScore = score, answeredCorrectly = false): void => {
    setRecentCorrectQuestion(
      answeredCorrectly && questionIndex + 1 < randomizedQuestions.length ? question : null
    )
    if (questionIndex === randomizedQuestions.length - 1 && !completionRecorded.current) {
      completionRecorded.current = true
      onCompleted(completedScore, randomizedQuestions.length)
    }
    setQuestionIndex((current) => current + 1)
    setAttempts(0)
    setSettled(false)
    setChoicesVisible(showChoicesAtStart)
    setFeedback('')
  }

  const revealAnswer = (): void => {
    if (!question || settled) return
    setRecentCorrectQuestion(null)
    setSettled(true)
    setFeedback(`${t('Pas de réponse')} · ${t('Réponse')} : ${question.name}`)
  }

  return (
    <div className="simple-marine-quiz-page">
      <AppModeSwitcher
        active="quiz"
        onChange={onModeChange}
        pageTitle={t('Quizz monde')}
        pageTitleAccessory={
          <QuizAchievementSpotlight history={history} newlyUnlocked={earnedAchievements} />
        }
        onOpenStatistics={onOpenStatistics}
        quizExperience="simple"
        onQuizExperienceChange={(experience) => {
          if (experience === 'curious') onSwitchToCurious()
        }}
      />
      <header className="simple-marine-live-heading">
        <div>
          <span>{t('MODE SIMPLE · OCÉANS ET MERS')}</span>
          <strong>
            {completed
              ? t('Partie terminée')
              : `${t('Question')} ${questionIndex + 1} / ${randomizedQuestions.length}`}
          </strong>
          <small>{t('Clique dans la zone marine qui porte le nom affiché.')}</small>
        </div>
        <div className="simple-marine-live-score">
          <span>{t('Score')}</span>
          <strong>
            {score.toLocaleString(language, { maximumFractionDigits: 1 })} /{' '}
            {randomizedQuestions.length}
          </strong>
        </div>
        <button type="button" onClick={onStop}>
          {t('Arrêter')}
        </button>
      </header>

      <main className="simple-marine-workspace">
        <section className="simple-marine-map-panel" aria-label={t('Carte des mers et océans')}>
          {!completed && question && (
            <div className="simple-marine-map-clue">
              <span>{t(question.kind === 'ocean' ? 'OCÉAN À TROUVER' : 'MER À TROUVER')}</span>
              <strong>{question.name}</strong>
            </div>
          )}
          <WorldMap
            showBorders
            showLabels={false}
            showMarineLabels
            showMarineBorders
            globeMode={globeMode}
            onToggleGlobeMode={onToggleGlobeMode}
            marineQuizActive={!completed && !settled}
            onMarineQuizClick={answer}
            quizEliminatedMarineIds={eliminatedIds}
            quizChoiceMarineIds={
              playStyle === 'choices' && choicesVisible && !settled
                ? marineChoices.map((choice) => choice.id)
                : []
            }
          />
        </section>

        <aside className="simple-marine-question-panel">
          {recentCorrectQuestion && (
            <div className="simple-marine-recent-answer" role="status">
              <span>{t('Réponse précédente')}</span>
              <strong>{recentCorrectQuestion.name}</strong>
              <small>{t('Bonne réponse !')}</small>
            </div>
          )}
          {completed ? (
            <>
              <span className="section-label">{t('BILAN')}</span>
              <h2>{t('Partie terminée !')}</h2>
              <QuizScoreHighlight
                label={t('Ton score')}
                value={`${score.toLocaleString(language, { maximumFractionDigits: 1 })} / ${randomizedQuestions.length}`}
              />
              <QuizAchievementWins achievements={earnedAchievements} />
              <button className="quiz-next-button" type="button" onClick={onStop}>
                {t('Retour au mode Simple')}
              </button>
            </>
          ) : question ? (
            <>
              <span className="section-label">
                {t(question.kind === 'ocean' ? 'OCÉAN À TROUVER' : 'MER À TROUVER')}
              </span>
              <h2>{question.name}</h2>
              <p>{t('Clique sur la carte dans cette étendue d’eau.')}</p>
              {playStyle === 'choices' &&
                (choicesVisible ? (
                  <p className="simple-quiz-choice-map-hint" role="status">
                    {t('Clique sur une zone marine verte sur la carte.')}
                  </p>
                ) : (
                  <button
                    className="simple-quiz-reveal-choices"
                    type="button"
                    onClick={() => setChoicesVisible(true)}
                  >
                    {t('Afficher les propositions')} · {marineChoices.length}
                  </button>
                ))}
              {feedback && (
                <div className="simple-marine-feedback" role="status">
                  {feedback}
                </div>
              )}
              <div className="simple-marine-actions">
                {!settled ? (
                  <button type="button" className="quiz-reveal-button" onClick={revealAnswer}>
                    {t('Voir la réponse')}
                  </button>
                ) : (
                  <button type="button" className="quiz-next-button" onClick={() => advance()}>
                    {questionIndex === randomizedQuestions.length - 1
                      ? t('Voir le résultat')
                      : t('Question suivante')}
                  </button>
                )}
              </div>
            </>
          ) : null}
        </aside>
      </main>
    </div>
  )
}
