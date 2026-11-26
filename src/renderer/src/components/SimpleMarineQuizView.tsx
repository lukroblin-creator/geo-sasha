import { useMemo, useState } from 'react'
import WorldMap from './WorldMapLoader'
import { AppModeSwitcher, type AppPrimaryMode } from './AppModeSwitcher'
import { useLanguage } from '../data/i18n'
import { shuffleItems } from '../data/quiz/useQuizSession'
import type { SimpleQuizPlayStyle } from './SimpleQuizSetup'
import type { SimpleMarineQuizQuestion } from '../data/quiz/simpleMarineQuiz'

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
  onSwitchToCurious
}: SimpleMarineQuizViewProps): React.JSX.Element {
  const { language, t } = useLanguage()
  const randomizedQuestions = useMemo(() => shuffleItems(questions), [questions])
  const [questionIndex, setQuestionIndex] = useState(0)
  const [attempts, setAttempts] = useState(0)
  const [score, setScore] = useState(0)
  const [settled, setSettled] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [choicesVisible, setChoicesVisible] = useState(showChoicesAtStart)
  const [feedback, setFeedback] = useState('')
  const [eliminatedIds, setEliminatedIds] = useState<string[]>([])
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
    setScore((current) => current + (attempts === 0 ? 1 : Math.max(0.1, 1 / (attempts + 1))))
    setSettled(true)
    setFeedback(t('Bonne réponse !'))
    if (playStyle === 'eliminate') {
      setEliminatedIds((current) =>
        current.includes(question.id) ? current : [...current, question.id]
      )
    }
  }

  const advance = (): void => {
    setQuestionIndex((current) => current + 1)
    setAttempts(0)
    setSettled(false)
    setRevealed(false)
    setChoicesVisible(showChoicesAtStart)
    setFeedback('')
  }

  const revealAnswer = (): void => {
    if (!question || settled) return
    setRevealed(true)
    setSettled(true)
    setFeedback(`${t('Réponse')} : ${question.name}`)
  }

  return (
    <div className="simple-marine-quiz-page">
      <AppModeSwitcher
        active="quiz"
        onChange={onModeChange}
        pageTitle={t('Quizz monde')}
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
          />
        </section>

        <aside className="simple-marine-question-panel">
          {completed ? (
            <>
              <span className="section-label">{t('BILAN')}</span>
              <h2>{t('Partie terminée !')}</h2>
              <p>
                {t('Ton score')} : {score.toLocaleString(language, { maximumFractionDigits: 1 })} /{' '}
                {randomizedQuestions.length}
              </p>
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
                  <div
                    className="simple-quiz-answer-choice-grid"
                    role="group"
                    aria-label={t('Propositions de réponse')}
                  >
                    {marineChoices.map((choice) => (
                      <button
                        key={choice.id}
                        type="button"
                        disabled={settled}
                        className={
                          settled && choice.id === question.id
                            ? revealed
                              ? undefined
                              : 'is-correct'
                            : undefined
                        }
                        onClick={() => answer(choice.id)}
                      >
                        {choice.name}
                      </button>
                    ))}
                  </div>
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
                  <button type="button" className="quiz-next-button" onClick={advance}>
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
