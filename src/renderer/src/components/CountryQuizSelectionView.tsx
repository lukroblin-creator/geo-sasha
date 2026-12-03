import { useMemo, useState } from 'react'
import WorldMap from './WorldMapLoader'
import countryCatalog from '../data/quiz/countryCatalog.json'
import { getFlagImageSource } from '../data/quiz/flagAssets'
import { useLanguage } from '../data/i18n'
import { AppModeSwitcher, type AppPrimaryMode } from './AppModeSwitcher'
import { MapFullscreenBar } from './MapFullscreenBar'
import type { CountryKnowledgeSettings } from '../data/quiz/countryKnowledgeSettings'

type CountryQuizSelectionViewProps = {
  globeMode: boolean
  onToggleGlobeMode: () => void
  isFullscreen: boolean
  onToggleFullscreen: () => void
  onOpenStatistics: () => void
  onStart: (alpha2: string) => void
  onModeChange: (mode: AppPrimaryMode) => void
  settings: CountryKnowledgeSettings
  onSettingsChange: (settings: CountryKnowledgeSettings) => void
}

export function CountryQuizSelectionView({
  onStart,
  onModeChange,
  globeMode,
  onToggleGlobeMode,
  isFullscreen,
  onToggleFullscreen,
  onOpenStatistics,
  settings,
  onSettingsChange
}: CountryQuizSelectionViewProps): React.JSX.Element {
  const { language, t } = useLanguage()
  const [selectedAlpha2, setSelectedAlpha2] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const countries = useMemo(() => {
    const countryNames = new Intl.DisplayNames([language], { type: 'region' })
    return countryCatalog
      .map((country) => ({
        alpha2: country.alpha2,
        name: countryNames.of(country.alpha2) ?? country.countryName,
        sourceFeatureId: country.sourceFeatureId
      }))
      .sort((first, second) => first.name.localeCompare(second.name, language))
  }, [language])
  const selectedCountry = countries.find((country) => country.alpha2 === selectedAlpha2)

  return (
    <main
      className={`country-quiz-selection-screen${isFullscreen ? ' map-fullscreen-screen country-select-map-fullscreen' : ''}`}
    >
      {isFullscreen && (
        <MapFullscreenBar
          title={t('Quiz pays')}
          onOpenStatistics={onOpenStatistics}
          onExit={onToggleFullscreen}
        />
      )}
      <AppModeSwitcher
        active="country-select"
        onChange={onModeChange}
        pageTitle={t('Quiz pays')}
        onOpenStatistics={onOpenStatistics}
        onToggleFullscreen={onToggleFullscreen}
        collapsible
      />

      <div className="country-quiz-selection-content">
        <section className="country-quiz-selection-map">
          <WorldMap
            showBorders
            showLabels
            globeMode={globeMode}
            onToggleGlobeMode={onToggleGlobeMode}
            onCountrySelected={(sourceFeatureId) => {
              const country = countries.find(
                (item) => item.sourceFeatureId === Number(sourceFeatureId)
              )
              if (country) setSelectedAlpha2(country.alpha2)
            }}
            onCountryDeselected={() => setSelectedAlpha2(null)}
          />
        </section>

        <aside className={`country-quiz-selection-card${selectedCountry ? ' is-selected' : ''}`}>
          <div className="section-label">{t('Quiz pays')}</div>
          {selectedCountry ? (
            <>
              <img
                className="country-quiz-selection-flag"
                src={getFlagImageSource(selectedCountry.alpha2)}
                alt={`${t('Drapeau de')} ${selectedCountry.name}`}
              />
              <h2>{selectedCountry.name}</h2>
              <p>
                {t(
                  'Réponds à des questions mélangées sur sa capitale, ses villes, ses reliefs, sa devise, ses langues officielles, son alphabet et son domaine internet. Les questions apparaissent lorsque les données locales sont disponibles.'
                )}
              </p>
              <button
                className="home-back-button country-knowledge-settings-toggle"
                type="button"
                aria-expanded={settingsOpen}
                onClick={() => setSettingsOpen((open) => !open)}
              >
                {t('Paramétrer la partie')}
              </button>
              {settingsOpen && (
                <div className="country-knowledge-settings">
                  <label>
                    <span>{t('Mode de réponse')}</span>
                    <select
                      value={settings.answerMode}
                      onChange={(event) =>
                        onSettingsChange({
                          ...settings,
                          answerMode: event.target.value as CountryKnowledgeSettings['answerMode']
                        })
                      }
                    >
                      <option value="free">{t('Réponse libre')}</option>
                      <option value="proposals">{t('Propositions')}</option>
                      <option value="mixed">{t('Choix à chaque question')}</option>
                    </select>
                  </label>
                  {settings.answerMode !== 'free' && (
                    <>
                      <label>
                        <span>{t('Nombre de propositions')}</span>
                        <select
                          value={settings.proposalCount}
                          onChange={(event) =>
                            onSettingsChange({
                              ...settings,
                              proposalCount: Number(event.target.value)
                            })
                          }
                        >
                          {[2, 3, 4, 5, 6, 7, 8].map((count) => (
                            <option value={count} key={count}>
                              {count}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="country-knowledge-settings-checkbox">
                        <input
                          type="checkbox"
                          checked={settings.showProposalsImmediately}
                          onChange={(event) =>
                            onSettingsChange({
                              ...settings,
                              showProposalsImmediately: event.target.checked
                            })
                          }
                        />
                        <span>{t('Afficher les propositions dès la question')}</span>
                      </label>
                    </>
                  )}
                </div>
              )}
              <button
                className="quiz-start-button"
                type="button"
                onClick={() => onStart(selectedCountry.alpha2)}
              >
                {t('Commencer le quiz pays')}
              </button>
            </>
          ) : (
            <div className="statistics-empty-selection">
              <h2>{t('Sélectionne un pays')}</h2>
              <p>{t('Les 195 pays du quiz sont disponibles.')}</p>
            </div>
          )}
        </aside>
      </div>
    </main>
  )
}
