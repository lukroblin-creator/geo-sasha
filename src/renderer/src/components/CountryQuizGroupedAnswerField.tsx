import type { KeyboardEvent, ReactNode } from 'react'
import { useLanguage } from '../data/i18n'

type CountryQuizGroupedAnswerFieldProps = {
  answerKey: string
  label: string
  correct: boolean
  incorrect: boolean
  values: string[]
  placeholder: string
  disabled: boolean
  onValueChange: (index: number, value: string) => void
  onRemove: (index: number) => void
  onAdd: () => void
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
  options?: { id: string; label: string }[]
  children?: ReactNode
}

export function CountryQuizGroupedAnswerField({
  answerKey,
  label,
  correct,
  incorrect,
  values,
  placeholder,
  disabled,
  onValueChange,
  onRemove,
  onAdd,
  onKeyDown,
  options,
  children
}: CountryQuizGroupedAnswerFieldProps): React.JSX.Element {
  const { t } = useLanguage()
  const datalistId = options ? `quiz-options-${answerKey}` : undefined

  return (
    <div
      className={`country-answer-field${correct ? ' is-correct' : incorrect ? ' is-incorrect' : ''}`}
    >
      <label>{label}</label>
      {values.map((value, index) => (
        <div className="quiz-multi-answer-row" key={`${answerKey}:${index}`}>
          <input
            data-quiz-answer-control
            data-quiz-answer-key={answerKey}
            className="country-answer-text-input"
            type="text"
            autoComplete="off"
            list={datalistId}
            value={value}
            onChange={(event) => onValueChange(index, event.target.value)}
            onKeyDown={onKeyDown}
            disabled={disabled}
            placeholder={placeholder}
          />
          <button
            type="button"
            onClick={() => onRemove(index)}
            aria-label={t('Supprimer cette réponse')}
          >
            −
          </button>
        </div>
      ))}
      {options && (
        <datalist id={datalistId}>
          {options.map(({ id, label }) => (
            <option key={id} value={label} />
          ))}
        </datalist>
      )}
      <button className="quiz-multi-answer-add" type="button" onClick={onAdd} disabled={disabled}>
        ＋ {t('Ajouter une réponse')}
      </button>
      {correct && <span className="country-answer-field-status">✓ {t('Bonne réponse !')}</span>}
      {children}
    </div>
  )
}
