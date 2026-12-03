import { useKeyboardShortcut } from '../data/keyboardShortcuts'
import { useState } from 'react'
import WorldMap from './WorldMapLoader'
import { getFlagImageSource } from '../data/quiz/flagAssets'
import {
  getCountryKnowledgeCountry,
  type CountryKnowledgeQuestion
} from '../data/quiz/countryKnowledge'
import { formatQuizScore, type QuizSession } from '../data/quiz/useQuizSession'
import { useLanguage } from '../data/i18n'
import { CorrectAnswerBanner } from './QuizPanels'
import { QuizReview } from './QuizReview'
import { useAdvanceQuestionOnEnter } from './useAdvanceQuestionOnEnter'
import { MapFullscreenBar } from './MapFullscreenBar'
import countryCatalog from '../data/quiz/countryCatalog.json'
import { getExplorationDetails } from '../data/geography/exploration'
import { QuizReviewCountryCard } from './QuizPanels'
import { QuizScoreHighlight } from './QuizScoreHighlight'
import { QuizAchievementSpotlight, QuizAchievementWins } from './QuizAchievementCelebration'
import type { QuizAchievementProgress } from '../data/quiz/quizRewards'
import type { QuizHistoryEntry } from '../data/quiz/quizHistory'
import {
  getCountryKnowledgeChoices,
  type CountryKnowledgeAnswerMode,
  type CountryKnowledgeSettings
} from '../data/quiz/countryKnowledgeSettings'

type CountryKnowledgeQuizViewProps = {
  alpha2: string
  globeMode: boolean
  onToggleGlobeMode: () => void
  onOpenStatistics: () => void
  session: QuizSession<CountryKnowledgeQuestion>
  settings: CountryKnowledgeSettings
  history: readonly QuizHistoryEntry[]
  earnedAchievements: readonly QuizAchievementProgress[]
  onAnswer: (answer: string) => void
  onRevealAnswer: () => void
  onNext: () => void
  onRestart: () => void
  onStop: () => void
}

export function CountryKnowledgeQuizView({
  alpha2,
  globeMode,
  onToggleGlobeMode,
  onOpenStatistics,
  session,
  settings,
  history,
  earnedAchievements,
  onAnswer,
  onRevealAnswer,
  onNext,
  onRestart,
  onStop
}: CountryKnowledgeQuizViewProps): React.JSX.Element {
  const [reviewAlpha2, setReviewAlpha2] = useState<string | null>(null)
  const [answerModeSelection, setAnswerModeSelection] = useState<{
    questionId: string
    mode: CountryKnowledgeAnswerMode
  } | null>(null)
  const [freeAnswerState, setFreeAnswerState] = useState({ questionId: '', value: '' })
  const { language, t } = useLanguage()
  const country = getCountryKnowledgeCountry(alpha2)
  const countryNames = new Intl.DisplayNames([language], { type: 'region' })
  const countryName = countryNames.of(alpha2) ?? country?.countryName ?? alpha2
  const question = session.questionOrder[session.questionIndex]
  const total = session.questionOrder.length
  const reviewCountry = reviewAlpha2
    ? (countryCatalog as { alpha2: string; sourceFeatureId: number; countryName: string }[]).find(
        (entry) => entry.alpha2 === reviewAlpha2
      )
    : undefined
  const reviewPlace = reviewCountry
    ? getExplorationDetails(reviewCountry.sourceFeatureId, reviewCountry.countryName, null)
    : null
  const questionSettled = session.answerCorrect === true || session.answerRevealed
  const answerMode =
    answerModeSelection?.questionId === question?.id
      ? answerModeSelection.mode
      : settings.answerMode
  const proposalChoicesDelayed =
    settings.answerMode === 'proposals' &&
    answerMode === 'proposals' &&
    !settings.showProposalsImmediately &&
    session.attemptCount === 0
  const freeAnswer = freeAnswerState.questionId === question?.id ? freeAnswerState.value : ''
  useAdvanceQuestionOnEnter(questionSettled && !session.completed, onNext)
  useKeyboardShortcut('quiz.stop', onStop)
  useKeyboardShortcut('quiz.restart', onRestart, session.completed)
  useKeyboardShortcut(
    'quiz.revealAnswer',
    onRevealAnswer,
    Boolean(question) && !questionSettled && !session.completed
  )
  const completedCount = session.questionIndex + (questionSettled ? 1 : 0)
  const progress = total ? (completedCount / total) * 100 : 0

  return (
    <main className="country-knowledge-screen map-fullscreen-screen country-knowledge-map-fullscreen">
      <MapFullscreenBar
        title={t('Quiz pays')}
        onOpenStatistics={onOpenStatistics}
        onExit={onStop}
        exitLabel="Arrêter le quiz"
        showSettings={false}
        titleAccessory={
          <QuizAchievementSpotlight history={history} newlyUnlocked={earnedAchievements} />
        }
      />

      <div className="country-knowledge-content">
        <section className="country-knowledge-map" aria-label={`${t('Carte')} ${countryName}`}>
          <WorldMap
            showBorders
            showLabels={false}
            globeMode={globeMode}
            onToggleGlobeMode={onToggleGlobeMode}
            quizTargetFeatureId={reviewCountry?.sourceFeatureId ?? country?.sourceFeatureId ?? null}
            quizTargetViewKey={
              reviewCountry
                ? `country-knowledge-review:${reviewCountry.alpha2}`
                : `country-knowledge:${alpha2}`
            }
            quizTargetMaxZoom={reviewCountry ? 4.5 : undefined}
            showQuizRevealCard={Boolean(reviewPlace)}
            quizRevealCard={
              reviewPlace ? (
                <QuizReviewCountryCard place={reviewPlace} onClose={() => setReviewAlpha2(null)} />
              ) : null
            }
          />
          <div className="country-knowledge-country-card">
            <img src={getFlagImageSource(alpha2)} alt={`${t('Drapeau de')} ${countryName}`} />
            <div>
              <span>{t('PAYS ÉTUDIÉ')}</span>
              <strong>{countryName}</strong>
            </div>
          </div>
        </section>

        <section className="country-knowledge-question-panel" aria-live="polite">
          {session.completed ? (
            <div className="country-knowledge-complete">
              <div className="section-label">{t('QUIZ TERMINÉ')}</div>
              <h2>{t('Bien joué !')}</h2>
              <QuizScoreHighlight
                label={t('Score :')}
                value={`${formatQuizScore(session.score, language)} / ${total}`}
              />
              <QuizAchievementWins achievements={earnedAchievements} />
              <QuizReview session={session} onSelectCountry={setReviewAlpha2} />
              <div className="country-knowledge-complete-actions">
                <button
                  className="quiz-start-button"
                  type="button"
                  data-shortcut-action="quiz.restart"
                  onClick={onRestart}
                >
                  {t('Rejouer ce pays')}
                </button>
                <button className="home-back-button" type="button" onClick={onStop}>
                  {t('Choisir un autre pays')}
                </button>
              </div>
            </div>
          ) : question ? (
            <>
              <div className="country-knowledge-progress">
                <div className="quiz-progress-row">
                  <span className="quiz-step">
                    {t('QUESTION')} {String(session.questionIndex + 1).padStart(2, '0')} / {total}
                  </span>
                  <span className="country-knowledge-score">
                    {t('Score :')} {formatQuizScore(session.score, language)}
                  </span>
                </div>
                <div
                  className="quiz-progress-track"
                  role="progressbar"
                  aria-label={t('Progression du quiz pays')}
                  aria-valuemin={0}
                  aria-valuemax={total}
                  aria-valuenow={completedCount}
                >
                  <span style={{ width: `${progress}%` }} />
                </div>
              </div>

              <div className="country-knowledge-question">
                <span className="country-knowledge-category">{question.category}</span>
                <h2>{question.prompt}</h2>
                {answerMode === 'mixed' ? (
                  <div className="country-knowledge-answer-mode" role="group">
                    <button
                      type="button"
                      onClick={() =>
                        question &&
                        setAnswerModeSelection({ questionId: question.id, mode: 'proposals' })
                      }
                    >
                      {t('Propositions')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        question &&
                        setAnswerModeSelection({ questionId: question.id, mode: 'free' })
                      }
                    >
                      {t('Réponse libre')}
                    </button>
                  </div>
                ) : (
                  <>
                    {settings.answerMode === 'mixed' && (
                      <button
                        className="country-knowledge-change-mode"
                        type="button"
                        onClick={() =>
                          question &&
                          setAnswerModeSelection({ questionId: question.id, mode: 'mixed' })
                        }
                      >
                        {t('Changer le mode de réponse')}
                      </button>
                    )}
                    {answerMode === 'free' || proposalChoicesDelayed ? (
                      <form
                        className="country-knowledge-free-answer"
                        onSubmit={(event) => {
                          event.preventDefault()
                          const answer = freeAnswer.trim()
                          if (answer && !questionSettled) onAnswer(answer)
                        }}
                      >
                        <input
                          type="text"
                          value={freeAnswer}
                          onChange={(event) =>
                            question &&
                            setFreeAnswerState({
                              questionId: question.id,
                              value: event.target.value
                            })
                          }
                          placeholder={t('Écris ta réponse')}
                          aria-label={t('Réponse')}
                          disabled={questionSettled}
                        />
                        <button type="submit" disabled={questionSettled || !freeAnswer.trim()}>
                          {t('Valider')}
                        </button>
                      </form>
                    ) : (
                      <div
                        className="country-knowledge-choices"
                        role="group"
                        aria-label={t('Choisir une réponse')}
                      >
                        {getCountryKnowledgeChoices(question, settings.proposalCount).map(
                          (choice) => {
                            const selected = session.selectedAnswer === choice
                            const resultClass = selected
                              ? session.answerCorrect
                                ? ' country-knowledge-choice-correct'
                                : ' country-knowledge-choice-incorrect'
                              : ''

                            return (
                              <button
                                key={choice}
                                className={`country-knowledge-choice${resultClass}`}
                                type="button"
                                onClick={() => onAnswer(choice)}
                                disabled={questionSettled}
                                aria-pressed={selected}
                              >
                                {choice}
                              </button>
                            )
                          }
                        )}
                      </div>
                    )}
                  </>
                )}

                {session.answerCorrect ? (
                  <CorrectAnswerBanner answer={question.answer}>
                    <span>{question.explanation}</span>
                  </CorrectAnswerBanner>
                ) : (
                  <div className="country-knowledge-feedback" aria-live="polite">
                    {!questionSettled ? (
                      <span>
                        {session.answerCorrect === false
                          ? `${t('Essai')} ${session.attemptCount} · ${t('Essaie encore.')}`
                          : answerMode === 'free' || proposalChoicesDelayed
                            ? t('Écris ta réponse')
                            : t('Choisis une réponse parmi les propositions.')}
                      </span>
                    ) : session.answerRevealed ? (
                      <span>
                        {t('Réponse')} : <strong>{question.answer}</strong>. {question.explanation}
                      </span>
                    ) : (
                      <span>
                        {t(
                          'Ce n’est pas la bonne réponse. Tu peux voir la solution ou passer à la suite.'
                        )}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="country-knowledge-actions">
                {!session.answerCorrect && !session.answerRevealed && (
                  <button
                    className="quiz-reveal-button"
                    type="button"
                    data-shortcut-action="quiz.revealAnswer"
                    onClick={onRevealAnswer}
                  >
                    {t('Voir la réponse')}
                  </button>
                )}
                {questionSettled && (
                  <button
                    className="quiz-next-button"
                    type="button"
                    data-shortcut-action="quiz.nextQuestion"
                    onClick={onNext}
                  >
                    {t(
                      session.questionIndex === total - 1 ? 'Voir le résultat' : 'Question suivante'
                    )}
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="country-knowledge-complete">
              <h2>{t('Aucune question disponible')}</h2>
              <button className="home-back-button" type="button" onClick={onStop}>
                {t('Retour aux pays')}
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
