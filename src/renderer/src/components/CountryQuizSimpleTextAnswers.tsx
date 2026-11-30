import type { KeyboardEvent } from 'react'
import { useLanguage } from '../data/i18n'
import { getFlagImageSource } from '../data/quiz/flagAssets'

type CountryNameSuggestion = { alpha2: string; name: string }

type CountryQuizSimpleTextAnswersProps = {
  countryNameEnabled: boolean
  countryName: string
  onCountryNameChange: (value: string) => void
  countryNameSuggestionsOpen: boolean
  onCountryNameSuggestionsOpenChange: (open: boolean) => void
  countryNameSuggestions: CountryNameSuggestion[]
  countryNameIsCorrect: boolean
  countryNameIsIncorrect: boolean
  countryIsHighlighted: boolean
  flagAnswerEnabled: boolean
  flagIsClue: boolean
  capitalEnabled: boolean
  capital: string
  onCapitalChange: (value: string) => void
  capitalSuggestionsOpen: boolean
  onCapitalSuggestionsOpenChange: (open: boolean) => void
  capitalSuggestions: string[]
  capitalIsCorrect: boolean
  capitalIsIncorrect: boolean
  capitalCorrectionSuggestion: string | null
  questionDisabled: boolean
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
}

export function CountryQuizSimpleTextAnswers({
  countryNameEnabled,
  countryName,
  onCountryNameChange,
  countryNameSuggestionsOpen,
  onCountryNameSuggestionsOpenChange,
  countryNameSuggestions,
  countryNameIsCorrect,
  countryNameIsIncorrect,
  countryIsHighlighted,
  flagAnswerEnabled,
  flagIsClue,
  capitalEnabled,
  capital,
  onCapitalChange,
  capitalSuggestionsOpen,
  onCapitalSuggestionsOpenChange,
  capitalSuggestions,
  capitalIsCorrect,
  capitalIsIncorrect,
  capitalCorrectionSuggestion,
  questionDisabled,
  onKeyDown
}: CountryQuizSimpleTextAnswersProps): React.JSX.Element {
  const { t } = useLanguage()

  return (
    <>
      {countryNameEnabled && (
        <div
          className={`country-answer-field${countryNameIsCorrect ? ' is-correct' : countryNameIsIncorrect ? ' is-incorrect' : ''}`}
        >
          <label htmlFor="quiz-country-name-answer">
            {t(countryIsHighlighted ? 'Nom du pays mis en évidence' : 'Nom du pays')}
          </label>
          <div className="country-answer-input-wrap">
            <input
              id="quiz-country-name-answer"
              data-quiz-answer-control
              data-quiz-answer-key="countryName"
              className="country-answer-text-input"
              type="text"
              autoComplete="off"
              value={countryName}
              onFocus={() => onCountryNameSuggestionsOpenChange(true)}
              onBlur={() => onCountryNameSuggestionsOpenChange(false)}
              onChange={(event) => {
                onCountryNameChange(event.target.value)
                onCountryNameSuggestionsOpenChange(true)
              }}
              onKeyDown={onKeyDown}
              disabled={questionDisabled || countryNameIsCorrect}
              placeholder={
                countryIsHighlighted
                  ? t('Écris le nom du pays sur la carte')
                  : t('Écris le nom du pays')
              }
              aria-autocomplete="list"
              aria-expanded={countryNameSuggestionsOpen && countryNameSuggestions.length > 0}
              aria-controls="quiz-country-name-suggestions"
            />
            {countryNameSuggestionsOpen &&
              countryNameSuggestions.length > 0 &&
              !questionDisabled &&
              !countryNameIsCorrect && (
                <div
                  id="quiz-country-name-suggestions"
                  className="country-answer-suggestions"
                  role="listbox"
                >
                  {countryNameSuggestions.map((choice) => (
                    <button
                      key={choice.alpha2}
                      type="button"
                      className="country-answer-suggestion"
                      role="option"
                      aria-selected={false}
                      onPointerDown={(event) => event.preventDefault()}
                      onClick={() => {
                        onCountryNameChange(choice.name)
                        onCountryNameSuggestionsOpenChange(false)
                      }}
                    >
                      <span>{choice.name}</span>
                      {!flagAnswerEnabled && !flagIsClue && (
                        <img src={getFlagImageSource(choice.alpha2)} alt="" />
                      )}
                    </button>
                  ))}
                </div>
              )}
          </div>
          {countryNameIsCorrect ? (
            <span className="country-answer-field-status">✓ {t('Bonne réponse !')}</span>
          ) : countryNameIsIncorrect ? (
            <span className="country-answer-field-error">{t('Essaie encore.')}</span>
          ) : null}
        </div>
      )}

      {capitalEnabled && (
        <div
          className={`country-answer-field${capitalIsCorrect ? ' is-correct' : capitalIsIncorrect ? ' is-incorrect' : ''}`}
        >
          <label htmlFor="quiz-capital-answer">{t('Capitale')}</label>
          <div className="country-answer-input-wrap">
            <input
              id="quiz-capital-answer"
              data-quiz-answer-control
              data-quiz-answer-key="capital"
              className="country-answer-text-input"
              type="text"
              autoComplete="off"
              value={capital}
              onFocus={() => onCapitalSuggestionsOpenChange(true)}
              onBlur={() => onCapitalSuggestionsOpenChange(false)}
              onChange={(event) => {
                onCapitalChange(event.target.value)
                onCapitalSuggestionsOpenChange(true)
              }}
              onKeyDown={onKeyDown}
              disabled={questionDisabled || capitalIsCorrect}
              placeholder={t('Écris le nom de la capitale')}
              aria-autocomplete="list"
              aria-expanded={capitalSuggestionsOpen && capitalSuggestions.length > 0}
              aria-controls="quiz-capital-suggestions"
            />
            {capitalSuggestionsOpen &&
              capitalSuggestions.length > 0 &&
              !questionDisabled &&
              !capitalIsCorrect && (
                <div
                  id="quiz-capital-suggestions"
                  className="country-answer-suggestions"
                  role="listbox"
                >
                  {capitalSuggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      className="country-answer-suggestion"
                      role="option"
                      aria-selected={false}
                      onPointerDown={(event) => event.preventDefault()}
                      onClick={() => {
                        onCapitalChange(suggestion)
                        onCapitalSuggestionsOpenChange(false)
                      }}
                    >
                      <span>{suggestion}</span>
                    </button>
                  ))}
                </div>
              )}
          </div>
          {capitalIsCorrect ? (
            <>
              <span className="country-answer-field-status">✓ {t('Bonne réponse !')}</span>
              {capitalCorrectionSuggestion && (
                <span className="country-answer-field-correction">
                  {t('Orthographe corrigée :')} {capitalCorrectionSuggestion}
                </span>
              )}
            </>
          ) : capitalIsIncorrect ? (
            <span className="country-answer-field-error">{t('Essaie encore.')}</span>
          ) : capitalCorrectionSuggestion ? (
            <span className="country-answer-field-correction" role="status">
              {t('Orthographe suggérée :')} {capitalCorrectionSuggestion}
            </span>
          ) : null}
        </div>
      )}
    </>
  )
}
