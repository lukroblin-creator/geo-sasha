import { useMemo, useRef, useState } from 'react'
import WorldMap from './WorldMapLoader'
import { AppModeSwitcher, type AppPrimaryMode } from './AppModeSwitcher'
import { useLanguage } from '../data/i18n'
import { shuffleItems } from '../data/quiz/useQuizSession'
import {
  getGeographicFeatureChoices,
  geographicFeatureTextAnswerMatches,
  type GeographicFeatureAnswerStyle,
  type GeographicFeatureQuizKind,
  type GeographicFeatureQuizQuestion
} from '../data/quiz/geographicFeatureQuiz'
import type { QuizHistoryQuestion } from '../data/quiz/quizHistory'
import { QuizScoreHighlight } from './QuizScoreHighlight'
import { QuizAchievementWins, QuizAchievementSpotlight } from './QuizAchievementCelebration'
import type { QuizAchievementProgress } from '../data/quiz/quizRewards'
import type { QuizHistoryEntry } from '../data/quiz/quizHistory'

type GeographicFeatureQuizViewProps = {
  kind: GeographicFeatureQuizKind
  questions: GeographicFeatureQuizQuestion[]
  answerStyle: GeographicFeatureAnswerStyle
  choiceCount: number
  globeMode: boolean
  onToggleGlobeMode: () => void
  onModeChange: (mode: AppPrimaryMode) => void
  onOpenStatistics: () => void
  onStop: () => void
  onExperienceChange: (experience: 'simple' | 'curious') => void
  onCompleted: (score: number, total: number, rows: QuizHistoryQuestion[]) => void
  earnedAchievements?: readonly QuizAchievementProgress[]
  history: readonly QuizHistoryEntry[]
}

const kindLabels: Record<GeographicFeatureQuizKind, string> = {
  mountains: 'Montagnes',
  summits: 'Sommets',
  rivers: 'Fleuves',
  marine: 'Mers et océans'
}

function formatCoordinates(longitude: number, latitude: number, language: string): string {
  const eastWest = longitude < 0 ? (language === 'en' ? 'W' : 'O') : 'E'
  const northSouth = latitude < 0 ? 'S' : 'N'
  return `${Math.abs(latitude).toFixed(1)}° ${northSouth}, ${Math.abs(longitude).toFixed(1)}° ${eastWest}`
}

export function GeographicFeatureQuizView({
  kind,
  questions,
  answerStyle,
  choiceCount,
  globeMode,
  onToggleGlobeMode,
  onModeChange,
  onOpenStatistics,
  onStop,
  onExperienceChange,
  onCompleted,
  earnedAchievements = [],
  history
}: GeographicFeatureQuizViewProps): React.JSX.Element {
  const { language, t } = useLanguage()
  const randomizedQuestions = useMemo(() => shuffleItems(questions), [questions])
  const [questionIndex, setQuestionIndex] = useState(0)
  const [attempts, setAttempts] = useState(0)
  const [score, setScore] = useState(0)
  const [settled, setSettled] = useState(false)
  const [answerValue, setAnswerValue] = useState('')
  const [feedback, setFeedback] = useState('')
  const [revealed, setRevealed] = useState(false)
  const completionRecorded = useRef(false)
  const questionRows = useRef(new Map<string, QuizHistoryQuestion>())
  const question = randomizedQuestions[questionIndex]
  const completed = questionIndex >= randomizedQuestions.length
  const choices = useMemo(
    () => (question ? getGeographicFeatureChoices(question, randomizedQuestions, choiceCount) : []),
    [choiceCount, question, randomizedQuestions]
  )

  const categoryName = t(kindLabels[kind])
  const answerQuestion = (answerId: string | null, selectedAnswer: string): void => {
    if (!question || settled) return
    if (answerId !== question.id) {
      setAttempts((current) => current + 1)
      setFeedback(t('Cette réponse ne correspond pas. Réessaie.'))
      return
    }
    const earnedPoints = attempts === 0 ? 1 : Math.max(0.1, 1 / (attempts + 1))
    const nextScore = score + earnedPoints
    setScore(nextScore)
    questionRows.current.set(question.id, {
      alpha2: null,
      entityKey: question.id,
      countryName: question.name,
      prompt:
        answerStyle === 'map'
          ? `${categoryName} · ${question.name}`
          : `${categoryName} · ${formatCoordinates(question.longitude, question.latitude, language)}`,
      answer: question.name,
      selectedAnswer,
      correct: true,
      revealed: false,
      attempts,
      points: earnedPoints
    })
    advance(nextScore)
  }

  const advance = (completedScore = score): void => {
    if (questionIndex === randomizedQuestions.length - 1 && !completionRecorded.current) {
      completionRecorded.current = true
      onCompleted(completedScore, randomizedQuestions.length, [...questionRows.current.values()])
    }
    setQuestionIndex((current) => current + 1)
    setAttempts(0)
    setSettled(false)
    setRevealed(false)
    setAnswerValue('')
    setFeedback('')
  }

  const submitTextAnswer = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    if (!question || settled) return
    if (!geographicFeatureTextAnswerMatches(answerValue, question.name)) {
      setAttempts((current) => current + 1)
      setFeedback(t('La réponse ne correspond pas. Vérifie l’orthographe et réessaie.'))
      return
    }
    answerQuestion(question.id, answerValue)
  }

  const revealAnswer = (): void => {
    if (!question || settled) return
    setRevealed(true)
    setSettled(true)
    setFeedback(`${t('Réponse')} : ${question.name}`)
    questionRows.current.set(question.id, {
      alpha2: null,
      entityKey: question.id,
      countryName: question.name,
      prompt:
        answerStyle === 'map'
          ? `${categoryName} · ${question.name}`
          : `${categoryName} · ${formatCoordinates(question.longitude, question.latitude, language)}`,
      answer: question.name,
      selectedAnswer: '',
      correct: false,
      revealed: true,
      attempts,
      points: 0
    })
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
        quizExperience="curious"
        onQuizExperienceChange={onExperienceChange}
      />
      <header className="simple-marine-live-heading">
        <div>
          <span>
            {categoryName.toLocaleUpperCase(language)} ·{' '}
            {t(
              answerStyle === 'text'
                ? 'RÉPONSE LIBRE'
                : answerStyle === 'choices'
                  ? 'CHOIX MULTIPLE'
                  : 'REPÉRAGE SUR LA CARTE'
            )}
          </span>
          <strong>
            {completed
              ? t('Partie terminée')
              : `${t('Question')} ${questionIndex + 1} / ${randomizedQuestions.length}`}
          </strong>
          <small>
            {t('Les données et les questions de cette partie fonctionnent hors ligne.')}
          </small>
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
        <section className="simple-marine-map-panel" aria-label={`${t('Carte')} · ${categoryName}`}>
          {question && !completed && (
            <div className="simple-marine-map-clue">
              <span>
                {t(answerStyle === 'map' ? 'ÉLÉMENT À REPÉRER' : 'POSITION À IDENTIFIER')}
              </span>
              <strong>
                {answerStyle === 'map'
                  ? question.name
                  : formatCoordinates(question.longitude, question.latitude, language)}
              </strong>
            </div>
          )}
          <WorldMap
            showBorders
            showLabels={false}
            showMarineLabels={kind === 'marine'}
            showMarineBorders={kind === 'marine'}
            showRivers={kind === 'rivers'}
            showMountains={kind === 'mountains'}
            showSummits={kind === 'summits'}
            globeMode={globeMode}
            onToggleGlobeMode={onToggleGlobeMode}
            marineQuizActive={kind === 'marine' && answerStyle === 'map' && !completed && !settled}
            onMarineQuizClick={(id) => answerQuestion(id, id ?? '')}
            physicalQuizActive={
              kind !== 'marine' && answerStyle === 'map' && !completed && !settled
            }
            onPhysicalQuizClick={(id) => answerQuestion(id, id ?? '')}
            physicalQuizTargetId={question?.id}
          />
        </section>

        <aside className="simple-marine-question-panel">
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
                {t('Retour au quiz')}
              </button>
            </>
          ) : question ? (
            <>
              <span className="section-label">{categoryName.toLocaleUpperCase(language)}</span>
              <h2>
                {answerStyle === 'map'
                  ? question.name
                  : t('Quel élément se trouve à cette position ?')}
              </h2>
              <p>
                {answerStyle === 'map'
                  ? t('Clique sur le repère correspondant sur la carte.')
                  : formatCoordinates(question.longitude, question.latitude, language)}
              </p>
              {answerStyle === 'choices' && (
                <div
                  className="geographic-feature-choices"
                  role="group"
                  aria-label={t('Choisir une réponse')}
                >
                  {choices.map((choice) => (
                    <button
                      key={choice.id}
                      type="button"
                      disabled={settled}
                      onClick={() => answerQuestion(choice.id, choice.name)}
                    >
                      {choice.name}
                    </button>
                  ))}
                </div>
              )}
              {answerStyle === 'text' && !settled && (
                <form className="geographic-feature-answer-form" onSubmit={submitTextAnswer}>
                  <label>
                    <span>{t('Ta réponse')}</span>
                    <input
                      value={answerValue}
                      onChange={(event) => setAnswerValue(event.target.value)}
                      autoComplete="off"
                    />
                  </label>
                  <button
                    className="quiz-submit-button"
                    type="submit"
                    disabled={!answerValue.trim()}
                  >
                    {t('Valider')}
                  </button>
                </form>
              )}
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
              {revealed && <p className="simple-quiz-revealed-answer">{question.name}</p>}
            </>
          ) : null}
        </aside>
      </main>
    </div>
  )
}
