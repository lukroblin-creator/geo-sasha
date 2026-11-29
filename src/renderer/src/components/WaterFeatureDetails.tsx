import { useEffect, useId, useRef, useState } from 'react'

import { useLanguage } from '../data/i18n'
import {
  formatWaterFeatureNumber,
  type MarineWaterFacts,
  type RiverWaterFacts
} from '../data/geography/physical/waterFeatureFacts'

type PopupPosition = 'left' | 'right'
type PopupAlignment = 'top' | 'center' | 'bottom'

type MarineWaterDetailsProps = {
  name: string
  kind: 'sea' | 'ocean'
  facts: MarineWaterFacts
  side: PopupPosition
  vertical: PopupAlignment
  onClose: () => void
  onShowDetails: () => void
}

type RiverWaterDetailsProps = {
  onShowDetails: () => void
  facts: RiverWaterFacts
}

export type WaterFeatureDetailTarget =
  | {
      type: 'marine'
      name: string
      kind: 'sea' | 'ocean'
      facts: MarineWaterFacts
      coordinates: { latitude: number; longitude: number }
    }
  | {
      type: 'river'
      name: string
      facts: RiverWaterFacts
      territoryName: string | null
      coordinates: { latitude: number; longitude: number }
    }

function localizeValue(
  values: MarineWaterFacts['fauna'] | RiverWaterFacts['fauna'],
  language: 'fr' | 'en' | 'es'
): string {
  return values.length ? values.map((value) => value[language]).join(', ') : 'ND'
}

export function MarineWaterDetails({
  name,
  kind,
  facts,
  side,
  vertical,
  onClose,
  onShowDetails
}: MarineWaterDetailsProps): React.JSX.Element {
  const { t, language } = useLanguage()
  const [collapsed, setCollapsed] = useState(false)
  const detailsId = `marine-details-${name.normalize('NFD').replace(/[^a-z0-9]+/gi, '-')}`
  const locale = language === 'fr' ? 'fr-FR' : language === 'es' ? 'es-ES' : 'en-US'
  const kindLabel = kind === 'ocean' ? t('Océan') : t('Mer')

  return (
    <section
      className={`map-resource-detail-popup map-marine-detail-popup open-${side} align-${vertical}`}
      role="dialog"
      aria-label={`${kindLabel} — ${name}`}
      onClick={(event) => event.stopPropagation()}
    >
      <span className="map-resource-popup-territory">{kindLabel}</span>
      <strong>{name}</strong>
      <div className="map-water-detail-actions">
        <button type="button" className="map-water-detail-collapse" onClick={onShowDetails}>
          {t('Fiche détaillée')}
        </button>
        <button
          type="button"
          className="map-water-detail-collapse"
          aria-expanded={!collapsed}
          aria-controls={detailsId}
          onClick={() => setCollapsed((current) => !current)}
        >
          {collapsed ? t('Développer la fiche') : t('Rétracter la fiche')}
        </button>
        <button
          type="button"
          className="map-resource-popup-close"
          aria-label={t('Fermer')}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div className="map-physical-detail-facts" id={detailsId} hidden={collapsed}>
        <div>
          <span>
            {t(
              facts.surfaceMethod === 'bathymetry'
                ? 'Surface calculée à partir de la bathymétrie'
                : 'Surface approximative'
            )}
          </span>
          <strong>
            {facts.surfaceKm2 === null
              ? 'ND'
              : `≈ ${formatWaterFeatureNumber(facts.surfaceKm2, locale)} km²`}
          </strong>
        </div>
        <div>
          <span>{t('Volume d’eau')}</span>
          <strong>
            {facts.volumeKm3 === null
              ? 'ND'
              : `≈ ${formatWaterFeatureNumber(facts.volumeKm3, locale)} km³`}
          </strong>
        </div>
        <div className="map-water-detail-fauna">
          <span>{t('Faune · exemples')}</span>
          <strong>{localizeValue(facts.fauna, language)}</strong>
        </div>
        <small>{t(facts.surfaceSource)}</small>
        {facts.faunaSource && <small>{t(facts.faunaSource)}</small>}
      </div>
    </section>
  )
}

export function RiverWaterDetails({
  facts,
  onShowDetails
}: RiverWaterDetailsProps): React.JSX.Element {
  const { t, language } = useLanguage()
  const locale = language === 'fr' ? 'fr-FR' : language === 'es' ? 'es-ES' : 'en-US'

  return (
    <>
      <div>
        <span>{t('Longueur approximative')}</span>
        <strong>
          {facts.lengthKm === null
            ? 'ND'
            : `≈ ${formatWaterFeatureNumber(facts.lengthKm, locale)} km`}
        </strong>
      </div>
      <div className="map-water-detail-fauna">
        <span>{t(facts.faunaScope ?? 'Faune · exemples')}</span>
        <strong>{localizeValue(facts.fauna, language)}</strong>
      </div>
      {facts.faunaBasin && (
        <small className="map-water-detail-source">
          {t('Bassin versant')}: {facts.faunaBasin}
          {facts.faunaCount !== null &&
            ` · ${formatWaterFeatureNumber(facts.faunaCount, locale)} ${t('espèces de poissons recensées')}`}
        </small>
      )}
      {facts.source && <small className="map-water-detail-source">{t(facts.source)}</small>}
      {facts.lengthSource && facts.lengthSource !== facts.source && (
        <small className="map-water-detail-source">{t(facts.lengthSource)}</small>
      )}
      {facts.faunaSource && (
        <small className="map-water-detail-source">{t(facts.faunaSource)}</small>
      )}
      <button type="button" className="map-water-detail-open" onClick={onShowDetails}>
        {t('Fiche détaillée')}
      </button>
    </>
  )
}

function getSourceUrl(source: string): string | null {
  if (source.includes('Global High-Resolution River Centerlines'))
    return 'https://doi.org/10.5066/P148UZ5V'
  if (source.includes('Marine Regions')) return 'https://www.marineregions.org/downloads.php'
  if (source.includes('IHO')) return 'https://doi.org/10.14284/323'
  if (source.includes('NOAA NCEI'))
    return 'https://www.ncei.noaa.gov/products/etopo-global-relief-model'
  if (source.includes('NOAA Fisheries')) return 'https://www.fisheries.noaa.gov/'
  if (source.includes('NOAA Ocean Exploration')) return 'https://oceanexplorer.noaa.gov/'
  if (source.includes('CCAMLR')) return 'https://www.ccamlr.org/'
  if (source.includes('HELCOM')) return 'https://helcom.fi/'
  if (source.includes('Ding et al.')) return 'https://doi.org/10.5281/zenodo.19511163'
  if (source.includes('ANA')) return 'https://www.gov.br/ana/pt-br'
  if (source.includes('U.S. Geological Survey')) return 'https://www.usgs.gov/'
  if (source.includes('ACIAR')) return 'https://www.aciar.gov.au/'
  return null
}

function SourceReference({ source }: { source: string }): React.JSX.Element {
  const { t } = useLanguage()
  const href = getSourceUrl(source)
  return (
    <li>
      {href ? (
        <a href={href} target="_blank" rel="noreferrer">
          {t(source)}
        </a>
      ) : (
        t(source)
      )}
    </li>
  )
}

export function WaterFeatureDetailDialog({
  feature,
  onClose
}: {
  feature: WaterFeatureDetailTarget
  onClose: () => void
}): React.JSX.Element {
  const { t, language } = useLanguage()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const locale = language === 'fr' ? 'fr-FR' : language === 'es' ? 'es-ES' : 'en-US'
  const formatNumber = (value: number | null, unit: string): string =>
    value === null ? 'ND' : `≈ ${formatWaterFeatureNumber(value, locale)} ${unit}`
  const kindLabel =
    feature.type === 'marine' ? t(feature.kind === 'ocean' ? 'Océan' : 'Mer') : t('Fleuve')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [])

  const references =
    feature.type === 'marine'
      ? [feature.facts.surfaceSource, feature.facts.faunaSource].filter(
          (source): source is string => Boolean(source)
        )
      : [feature.facts.source, feature.facts.lengthSource, feature.facts.faunaSource].filter(
          (source, index, all): source is string => Boolean(source) && all.indexOf(source) === index
        )

  return (
    <dialog
      ref={dialogRef}
      className="water-feature-detail-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <header className="water-feature-detail-header">
        <div>
          <span>{kindLabel}</span>
          <h2 id={titleId}>{feature.name}</h2>
        </div>
        <button type="button" aria-label={t('Fermer')} onClick={onClose}>
          ×
        </button>
      </header>

      <section className="water-feature-detail-section">
        <h3>{t('Données disponibles')}</h3>
        {feature.type === 'marine' ? (
          <dl className="water-feature-detail-grid">
            <div>
              <dt>{t('Surface de la zone')}</dt>
              <dd>{formatNumber(feature.facts.surfaceKm2, 'km²')}</dd>
            </div>
            <div>
              <dt>{t('Surface du fond marin')}</dt>
              <dd>{formatNumber(feature.facts.seabedSurfaceKm2, 'km²')}</dd>
            </div>
            <div>
              <dt>{t('Volume d’eau')}</dt>
              <dd>{formatNumber(feature.facts.volumeKm3, 'km³')}</dd>
            </div>
            <div>
              <dt>{t('Coordonnées du point sélectionné')}</dt>
              <dd>
                {feature.coordinates.latitude.toLocaleString(locale, { maximumFractionDigits: 4 })}
                °,{' '}
                {feature.coordinates.longitude.toLocaleString(locale, { maximumFractionDigits: 4 })}
                °
              </dd>
            </div>
          </dl>
        ) : (
          <dl className="water-feature-detail-grid">
            <div>
              <dt>{t('Longueur approximative')}</dt>
              <dd>{formatNumber(feature.facts.lengthKm, 'km')}</dd>
            </div>
            <div>
              <dt>{t('Pays ou territoire')}</dt>
              <dd>{feature.territoryName ?? 'ND'}</dd>
            </div>
            <div>
              <dt>{t('Bassin versant')}</dt>
              <dd>{feature.facts.faunaBasin ?? 'ND'}</dd>
            </div>
            <div>
              <dt>{t('Espèces recensées dans le bassin')}</dt>
              <dd>
                {feature.facts.faunaCount === null
                  ? 'ND'
                  : formatWaterFeatureNumber(feature.facts.faunaCount, locale)}
              </dd>
            </div>
            <div>
              <dt>{t('Coordonnées du point sélectionné')}</dt>
              <dd>
                {feature.coordinates.latitude.toLocaleString(locale, { maximumFractionDigits: 4 })}
                °,{' '}
                {feature.coordinates.longitude.toLocaleString(locale, { maximumFractionDigits: 4 })}
                °
              </dd>
            </div>
          </dl>
        )}
      </section>

      <section className="water-feature-detail-section">
        <h3>{t('Faune · exemples')}</h3>
        {feature.type === 'river' && feature.facts.faunaBasin && (
          <p className="water-feature-detail-note">
            {t('Poissons recensés dans le bassin versant')} : {feature.facts.faunaBasin}.{' '}
            {t('La source ne garantit pas leur présence dans le tronçon affiché.')}
          </p>
        )}
        {feature.type === 'marine' && (
          <p className="water-feature-detail-note">
            {t('Ces espèces sont des exemples et ne constituent pas un inventaire exhaustif.')}
          </p>
        )}
        {feature.facts.fauna.length ? (
          <ul className="water-feature-detail-species">
            {feature.facts.fauna.map((species) => (
              <li key={species.fr}>{species[language]}</li>
            ))}
          </ul>
        ) : (
          <p>ND</p>
        )}
      </section>

      <section className="water-feature-detail-section">
        <h3>{t('Méthode et sources')}</h3>
        {feature.type === 'marine' && (
          <p className="water-feature-detail-note">
            {t(
              feature.facts.surfaceMethod === 'bathymetry'
                ? 'Les valeurs marines sont des calculs issus de modèles bathymétriques, pas des mesures directes.'
                : 'La surface est estimée depuis les contours simplifiés de la carte ; ce n’est pas une mesure bathymétrique.'
            )}
          </p>
        )}
        {feature.type === 'river' && feature.facts.lengthKm !== null && (
          <p className="water-feature-detail-note">
            {t(
              feature.facts.lengthSource?.includes('Global High-Resolution River Centerlines')
                ? 'La longueur est calculée sur le tracé central USGS et peut différer selon la définition du fleuve.'
                : 'La longueur affichée est une valeur de référence approximative.'
            )}
          </p>
        )}
        {references.length ? (
          <ul className="water-feature-detail-sources">
            {references.map((source) => (
              <SourceReference key={source} source={source} />
            ))}
          </ul>
        ) : (
          <p>ND</p>
        )}
        {feature.type === 'marine' && feature.facts.surfaceMethod === 'cartographic-estimate' && (
          <p className="water-feature-detail-note">
            {t('Le volume n’est pas déduit de la surface estimée.')}
          </p>
        )}
      </section>
    </dialog>
  )
}
