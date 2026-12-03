import type { ReactNode } from 'react'
import { useLanguage } from '../data/i18n'
import { SkinSelector } from './AppModeSwitcher'
import { SettingsMenu } from './SettingsMenu'

type MapFullscreenBarProps = {
  title: string
  onOpenStatistics: () => void
  onExit: () => void
  exitLabel?: string
  showSettings?: boolean
  titleAccessory?: ReactNode
}

export function MapFullscreenBar({
  title,
  onOpenStatistics,
  onExit,
  exitLabel,
  showSettings = true,
  titleAccessory
}: MapFullscreenBarProps): React.JSX.Element {
  const { t } = useLanguage()

  return (
    <header className="map-fullscreen-bar">
      <div className="map-fullscreen-bar-title">
        <strong>{title}</strong>
        {titleAccessory}
      </div>
      <div className="map-fullscreen-bar-actions">
        <SkinSelector compact />
        {showSettings && <SettingsMenu />}
        <button
          className="map-fullscreen-action"
          type="button"
          data-shortcut-action="app.mode.statistics"
          onClick={onOpenStatistics}
        >
          {t('Statistiques')}
        </button>
        <button className="map-fullscreen-exit" type="button" onClick={onExit}>
          {t(exitLabel ?? 'Quitter le plein écran')}
        </button>
      </div>
    </header>
  )
}
