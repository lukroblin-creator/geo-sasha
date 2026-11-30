import type { KeyboardEvent } from 'react'
import { useLanguage } from '../data/i18n'
import { getFlagImageSource } from '../data/quiz/flagAssets'
import type { CountryQuizQuestion } from '../data/quiz/countryQuiz'
import { CountryQuizFlagFilters, type CountryQuizFlagFiltersProps } from './CountryQuizFlagFilters'

type CountryQuizFlagAnswerFieldProps = {
  choices: CountryQuizQuestion['flagChoices']
  selectedAlpha2: string | null
  onSelect: (alpha2: string) => void
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>, alpha2: string) => void
  getCountryName: (alpha2: string) => string
  disabled: boolean
  isCorrect: boolean
  isIncorrect: boolean
  filters: Omit<CountryQuizFlagFiltersProps, 'questionDisabled' | 'flagIsCorrect'>
}

export function CountryQuizFlagAnswerField({
  choices,
  selectedAlpha2,
  onSelect,
  onKeyDown,
  getCountryName,
  disabled,
  isCorrect,
  isIncorrect,
  filters
}: CountryQuizFlagAnswerFieldProps): React.JSX.Element {
  const { t } = useLanguage()

  return (
    <div
      className={`country-answer-field country-flag-answer-field${isCorrect ? ' is-correct' : isIncorrect ? ' is-incorrect' : ''}`}
    >
      <span>{t('Choisis le drapeau correspondant')}</span>
      {isCorrect ? (
        <span className="country-answer-field-status">✓ {t('Bonne réponse !')}</span>
      ) : isIncorrect ? (
        <span className="country-answer-field-error">{t('Essaie encore.')}</span>
      ) : null}
      <div className="country-flag-answer-layout">
        <CountryQuizFlagFilters
          {...filters}
          questionDisabled={disabled}
          flagIsCorrect={isCorrect}
        />
        <div className="country-flag-choices" role="group" aria-label={t('Choisir un drapeau')}>
          {choices.map((choice) => (
            <button
              key={choice.alpha2}
              data-quiz-answer-control
              data-quiz-answer-key="flag"
              className={`country-flag-choice${selectedAlpha2 === choice.alpha2 ? ' selected' : ''}`}
              type="button"
              onClick={() => onSelect(choice.alpha2)}
              onKeyDown={(event) => onKeyDown(event, choice.alpha2)}
              disabled={disabled || isCorrect}
              aria-label={`${t('Choisir le drapeau')} ${getCountryName(choice.alpha2) || choice.frenchName}`}
              aria-pressed={selectedAlpha2 === choice.alpha2}
            >
              <img src={getFlagImageSource(choice.alpha2)} alt="" />
            </button>
          ))}
          {choices.length === 0 && (
            <p className="country-flag-no-results">
              {t('Aucun drapeau ne correspond à ces filtres.')}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
