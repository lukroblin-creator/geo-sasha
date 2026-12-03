import type { Dispatch, SetStateAction } from 'react'
import { useLanguage } from '../data/i18n'
import {
  flagNamedColorOptions,
  type FlagAspectRatio,
  type FlagNamedColorFilterId,
  type FlagPolygonDrawing,
  type FlagRatioRange
} from '../data/quiz/flagAssets'
import { FlagRatioFilter } from './FlagRatioFilter'

type PolygonShape = { name: string; vertexCount: number }

export type CountryQuizFlagFiltersProps = {
  flagColorDraft: string
  setFlagColorDraft: Dispatch<SetStateAction<string>>
  flagColorFilters: string[]
  setFlagColorFilters: Dispatch<SetStateAction<string[]>>
  flagNamedColorFilters: FlagNamedColorFilterId[]
  setFlagNamedColorFilters: Dispatch<SetStateAction<FlagNamedColorFilterId[]>>
  flagBandCount: number
  setFlagBandCount: Dispatch<SetStateAction<number>>
  flagHorizontalBandsOnly: boolean
  setFlagHorizontalBandsOnly: Dispatch<SetStateAction<boolean>>
  flagVerticalBandsOnly: boolean
  setFlagVerticalBandsOnly: Dispatch<SetStateAction<boolean>>
  flagObliqueBandsOnly: boolean
  setFlagObliqueBandsOnly: Dispatch<SetStateAction<boolean>>
  flagAspectRatioRange: FlagRatioRange | null
  setFlagAspectRatioRange: Dispatch<SetStateAction<FlagRatioRange | null>>
  flagPolygonDrawing: FlagPolygonDrawing | null
  setFlagPolygonDrawing: Dispatch<SetStateAction<FlagPolygonDrawing | null>>
  availableFlagRatios: FlagAspectRatio[]
  availablePolygonShapes: PolygonShape[]
  maximumFlagBandCount: number
  questionDisabled: boolean
  flagIsCorrect: boolean
}

export function CountryQuizFlagFilters({
  flagColorDraft,
  setFlagColorDraft,
  flagColorFilters,
  setFlagColorFilters,
  flagNamedColorFilters,
  setFlagNamedColorFilters,
  flagBandCount,
  setFlagBandCount,
  flagHorizontalBandsOnly,
  setFlagHorizontalBandsOnly,
  flagVerticalBandsOnly,
  setFlagVerticalBandsOnly,
  flagObliqueBandsOnly,
  setFlagObliqueBandsOnly,
  flagAspectRatioRange,
  setFlagAspectRatioRange,
  flagPolygonDrawing,
  setFlagPolygonDrawing,
  availableFlagRatios,
  availablePolygonShapes,
  maximumFlagBandCount,
  questionDisabled,
  flagIsCorrect
}: CountryQuizFlagFiltersProps): React.JSX.Element {
  const { t } = useLanguage()
  return (
    <div className="country-flag-filters">
      <div className="country-flag-color-filter">
        <label htmlFor="flag-color-picker">{t('Couleur personnalisée')}</label>
        <div className="country-flag-custom-color-row">
          <input
            id="flag-color-picker"
            type="color"
            value={flagColorDraft}
            onChange={(event) => setFlagColorDraft(event.target.value)}
            aria-label={t('Choisir une couleur de drapeau')}
            disabled={questionDisabled || flagIsCorrect}
          />
          <button
            type="button"
            onClick={() =>
              setFlagColorFilters((current) =>
                current.includes(flagColorDraft) ? current : [...current, flagColorDraft]
              )
            }
            disabled={
              questionDisabled || flagIsCorrect || flagColorFilters.includes(flagColorDraft)
            }
          >
            {t('Ajouter la couleur')}
          </button>
        </div>
        <div
          className="country-flag-color-chips"
          role="group"
          aria-label={t('Couleurs du drapeau')}
        >
          {flagColorFilters.map((color) => (
            <button
              key={color}
              type="button"
              className="country-flag-color-chip"
              style={{ backgroundColor: color }}
              title={`${t('Retirer le filtre')} ${color}`}
              aria-label={`${t('Retirer le filtre de couleur')} ${color}`}
              onClick={() =>
                setFlagColorFilters((current) => current.filter((item) => item !== color))
              }
              disabled={questionDisabled || flagIsCorrect}
            />
          ))}
        </div>
      </div>
      <div className="country-flag-named-color-filter">
        <div className="country-flag-named-color-heading">
          <span>{t('Couleurs du drapeau')}</span>
          <small>{t('Toutes les couleurs sélectionnées sont requises.')}</small>
        </div>
        <div className="country-flag-named-color-options">
          {flagNamedColorOptions.map((option) => {
            const isSelected = flagNamedColorFilters.includes(option.id)
            return (
              <label
                key={option.id}
                className="country-flag-named-color-option"
                title={t(option.label)}
                aria-label={t(option.label)}
              >
                <input
                  type="checkbox"
                  checked={isSelected}
                  aria-label={t(option.label)}
                  onChange={() =>
                    setFlagNamedColorFilters((current) =>
                      isSelected
                        ? current.filter((id) => id !== option.id)
                        : [...current, option.id]
                    )
                  }
                  disabled={questionDisabled || flagIsCorrect}
                />
                <span
                  className="country-flag-named-color-swatch"
                  style={{ backgroundColor: option.swatch }}
                  aria-hidden="true"
                />
                <span className="country-flag-named-color-label">{t(option.label)}</span>
              </label>
            )
          })}
        </div>
      </div>
      <div className="country-flag-band-filter">
        <div className="country-flag-band-heading">
          <label htmlFor="flag-band-count">{t('Nombre de bandes')}</label>
          <output htmlFor="flag-band-count">
            {flagBandCount === 0 ? t('Tous') : flagBandCount}
          </output>
        </div>
        <input
          id="flag-band-count"
          className="country-flag-band-slider"
          type="range"
          min={0}
          max={maximumFlagBandCount}
          step={1}
          value={flagBandCount}
          onChange={(event) => setFlagBandCount(Number(event.target.value))}
          aria-label={t('Nombre de bandes')}
          disabled={questionDisabled || flagIsCorrect}
        />
        <div className="country-flag-band-options">
          <label>
            <input
              type="checkbox"
              checked={flagHorizontalBandsOnly}
              onChange={(event) => setFlagHorizontalBandsOnly(event.target.checked)}
              disabled={questionDisabled || flagIsCorrect}
            />
            {t('Horizontales')}
          </label>
          <label>
            <input
              type="checkbox"
              checked={flagVerticalBandsOnly}
              onChange={(event) => setFlagVerticalBandsOnly(event.target.checked)}
              disabled={questionDisabled || flagIsCorrect}
            />
            {t('Verticales')}
          </label>
          <label>
            <input
              type="checkbox"
              checked={flagObliqueBandsOnly}
              onChange={(event) => setFlagObliqueBandsOnly(event.target.checked)}
              disabled={questionDisabled || flagIsCorrect}
            />
            {t('Obliques')}
          </label>
        </div>
      </div>
      <FlagRatioFilter
        availableRatios={availableFlagRatios}
        availablePolygonShapes={availablePolygonShapes}
        selectedRatioRange={flagAspectRatioRange}
        selectedPolygon={flagPolygonDrawing}
        onRatioRangeChange={setFlagAspectRatioRange}
        onPolygonChange={setFlagPolygonDrawing}
        disabled={questionDisabled || flagIsCorrect}
      />
    </div>
  )
}
