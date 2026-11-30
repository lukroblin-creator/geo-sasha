import type { CSSProperties, JSX } from 'react'
import { useLanguage } from '../data/i18n'
import { supplementalQuizFactOptions } from '../data/quiz/quizTypes'
import type { QuizSession } from '../data/quiz/useQuizSession'

export function QuizReview<Question>({
  session,
  onSelectCountry
}: {
  session: QuizSession<Question>
  onSelectCountry?: (alpha2: string) => void
}): JSX.Element {
  const { t } = useLanguage()
  const rows = session.questionHistory
  return (
    <section className="quiz-review" aria-label={t('Révision des réponses')}>
      <h3>{t('Révision des réponses')}</h3>
      <ol>
        {rows.map((row, index) => {
          const question = row.question as {
            prompt?: string
            answer?: string
            countryName?: string
            frenchCountryName?: string
            capitalName?: string
            countryAnswerGroup?: { alpha2: string; name: string }[]
            alpha2?: string
          }
          const prompt =
            question.prompt ??
            (question.frenchCountryName && question.capitalName
              ? t('Pays à retrouver')
              : question.capitalName && question.countryName
                ? `${t('Capitale de')} ${question.countryName}`
                : question.frenchCountryName
                  ? t('Pays à retrouver')
                  : question.countryName
                    ? t('Drapeau à reconnaître')
                    : `${t('Question')} ${index + 1}`)
          const answer = question.prompt
            ? (question.answer ?? '—')
            : (question.countryAnswerGroup?.length ?? 0) > 1
              ? question.countryAnswerGroup?.map(({ name }) => name).join(', ')
              : question.frenchCountryName && question.capitalName
                ? `${question.frenchCountryName} · ${question.capitalName}`
                : (question.capitalName ??
                  question.frenchCountryName ??
                  question.countryName ??
                  question.answer ??
                  '—')
          let submitted = row.selectedAnswer ?? ''
          if (submitted.startsWith('{')) {
            try {
              const outcomes = JSON.parse(submitted) as Record<string, unknown>
              if (Array.isArray(outcomes.foundValues)) {
                submitted = (outcomes.foundValues as string[]).join(', ')
              } else {
                const labels: Record<string, string> = {
                  countryOnMap: 'Territoire sur la carte',
                  countryName: 'Nom du pays',
                  capital: 'Capitale',
                  flag: 'Drapeau',
                  ...Object.fromEntries(
                    supplementalQuizFactOptions.map(({ id, label }) => [id, label])
                  )
                }
                submitted = Object.entries(outcomes)
                  .map(([key, value]) => `${t(labels[key] ?? key)} ${value ? '✓' : '×'}`)
                  .join(' · ')
              }
            } catch {
              // Keep the original answer if a historical entry cannot be parsed.
            }
          }
          const status = row.correct
            ? t('Réussi')
            : row.revealed
              ? t('Solution consultée')
              : t('À revoir')
          const attempts = Math.max(0, ...Object.values(row.answerAttempts))
          const hue = Math.max(0, 145 - Math.max(0, attempts - 1) * 72.5)
          return (
            <li
              key={`${index}:${prompt}`}
              className={`${row.correct ? 'is-correct' : 'is-incorrect'}${onSelectCountry && question.alpha2 ? ' is-clickable' : ''}`}
              style={{ '--quiz-review-hue': hue } as CSSProperties}
            >
              {onSelectCountry && question.alpha2 ? (
                <button
                  className="quiz-review-row-button"
                  type="button"
                  onClick={() => onSelectCountry(question.alpha2!)}
                  aria-label={`${prompt} · ${answer}`}
                >
                  <span className="quiz-review-number">{index + 1}</span>
                  <span className="quiz-review-copy">
                    <strong>{prompt}</strong>
                    <span>
                      {t('Réponse correcte')} : {answer}
                    </span>
                    {submitted && (
                      <span>
                        {t('Ta réponse')} : {submitted}
                      </span>
                    )}
                  </span>
                  <small>
                    {attempts} {t(attempts === 1 ? 'essai' : 'essais')} · {status}
                  </small>
                </button>
              ) : (
                <>
                  <span className="quiz-review-number">{index + 1}</span>
                  <div>
                    <strong>{prompt}</strong>
                    <span>
                      {t('Réponse correcte')} : {answer}
                    </span>
                    {submitted && (
                      <span>
                        {t('Ta réponse')} : {submitted}
                      </span>
                    )}
                  </div>
                  <small>
                    {attempts} {t(attempts === 1 ? 'essai' : 'essais')} · {status}
                  </small>
                </>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
