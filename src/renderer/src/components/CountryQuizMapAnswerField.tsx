import type { ReactNode } from 'react'
import { useLanguage } from '../data/i18n'
import type { MapProximityResult } from '../data/quiz/mapProximity'

type CountryQuizMapAnswerFieldProps = {
  enabled: boolean
  multiple: boolean
  selectedAlpha2s: string[]
  displayCountryName: (alpha2: string) => string
  selectedNamesRevealed: boolean
  selectedMapCountry: { name: string } | null
  revealSingleAnswerName: boolean
  isCorrect: boolean
  isIncorrect: boolean
  mapProximity: MapProximityResult | null
  groupedFeedback?: ReactNode
  language: string
}

export function CountryQuizMapAnswerField({
  enabled,
  multiple,
  selectedAlpha2s,
  displayCountryName,
  selectedNamesRevealed,
  selectedMapCountry,
  revealSingleAnswerName,
  isCorrect,
  isIncorrect,
  mapProximity,
  groupedFeedback,
  language
}: CountryQuizMapAnswerFieldProps): React.JSX.Element | null {
  const { t } = useLanguage()
  if (!enabled) return null

  if (multiple) {
    return (
      <div
        className={`country-answer-map-selection${isCorrect ? ' is-correct' : isIncorrect ? ' is-incorrect' : ''}`}
      >
        <span className="answer-placeholder-icon">⌖</span>
        <div className="country-answer-map-selection-content">
          <strong>{t('Sélectionne les pays sur la carte')}</strong>
          <span>
            {selectedAlpha2s.length
              ? selectedNamesRevealed
                ? selectedAlpha2s.map(displayCountryName).join(', ')
                : `${selectedAlpha2s.length} ${t(selectedAlpha2s.length === 1 ? 'territoire sélectionné' : 'territoires sélectionnés')}`
              : t('Aucun pays sélectionné')}
          </span>
          {groupedFeedback}
        </div>
        {isCorrect && <span className="country-answer-field-status">✓ {t('Bonne réponse !')}</span>}
      </div>
    )
  }

  return (
    <div
      className={`country-answer-map-selection${isCorrect ? ' is-correct' : isIncorrect ? ' is-incorrect' : ''}`}
      aria-live="polite"
    >
      <span className="answer-placeholder-icon">⌖</span>
      <div className="country-answer-map-selection-content">
        <span>
          {selectedMapCountry
            ? revealSingleAnswerName
              ? `${t('Pays sélectionné')} : ${selectedMapCountry.name}`
              : t('Territoire sélectionné')
            : t('Sélectionne un pays sur la carte.')}
        </span>
        {mapProximity !== null && (
          <div className="country-answer-map-proximity" aria-live="polite">
            <strong>
              {t('Précision du clic :')} {mapProximity.score} %
            </strong>
            {mapProximity.distanceKm !== null && (
              <span>
                {t('Distance estimée jusqu’au centre du pays cible :')}{' '}
                {mapProximity.distanceKm.toLocaleString(language)} km
              </span>
            )}
            <small>{t('Indice pour ton prochain clic · sans effet sur le score du quiz.')}</small>
          </div>
        )}
      </div>
      {isCorrect && <span className="country-answer-field-status">✓ {t('Bonne réponse !')}</span>}
      {isIncorrect && <span className="country-answer-field-error">{t('Essaie encore.')}</span>}
    </div>
  )
}
