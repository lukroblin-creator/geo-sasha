import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ShortcutKeyboardDialog } from './ShortcutKeyboardDialog'
import { useLanguage } from '../data/i18n'
import { getBundledSourceCitations, sourceCatalog } from '../data/sourceCatalog'
import type { SourceCatalogEntry } from '../data/sourceCatalog'
import {
  formatShortcutBinding,
  keyboardShortcutActions,
  shortcutBindingFromEvent,
  useKeyboardShortcut,
  useKeyboardShortcuts
} from '../data/keyboardShortcuts'
import type { KeyboardShortcutActionId, ShortcutModifier } from '../data/keyboardShortcuts'
import {
  parseShortcutPreset,
  readShortcutPresets,
  shortcutPresetsStorageKey,
  type ShortcutPreset
} from '../data/shortcutPresets'
import type { KeyboardShortcutBinding } from '../data/shortcutKeys'
import {
  getMapMagnifierScrollPreference,
  mapMagnifierScrollPreferenceEvent,
  saveMapMagnifierScrollPreference
} from './mapMagnifierUtils'

export function SettingsMenu({
  floating = false
}: {
  floating?: boolean
}): React.JSX.Element | null {
  const { language, setLanguage, t } = useLanguage()
  const [magnifierScrollPreference, setMagnifierScrollPreference] = useState(
    getMapMagnifierScrollPreference
  )
  const [open, setOpen] = useState(false)
  const [menuPinned, setMenuPinned] = useState(false)
  const [activePanel, setActivePanel] = useState<'general' | 'shortcuts'>('general')
  const [shortcutSearch, setShortcutSearch] = useState('')
  const [keyboardVisible, setKeyboardVisible] = useState(false)
  const keyboardTrigger = useRef<HTMLButtonElement>(null)
  const [recordingAction, setRecordingAction] = useState<KeyboardShortcutActionId | null>(null)
  const [shortcutMessage, setShortcutMessage] = useState('')
  const [shortcutPresets, setShortcutPresets] = useState(() =>
    readShortcutPresets(keyboardShortcutActions.map(({ id }) => id))
  )
  const [presetName, setPresetName] = useState('')
  const [isNamingShortcutPreset, setIsNamingShortcutPreset] = useState(false)
  const presetNameInput = useRef<HTMLInputElement>(null)
  const [selectedPresetName, setSelectedPresetName] = useState('')
  const [isPresetDragOver, setIsPresetDragOver] = useState(false)
  const presetDragDepthRef = useRef(0)
  const [sourcesExpanded, setSourcesExpanded] = useState(false)
  const [sourceSearch, setSourceSearch] = useState('')
  const [profileSources, setProfileSources] = useState<SourceCatalogEntry[]>([])
  const menuRef = useRef<HTMLDivElement>(null)
  const pendingModifiersRef = useRef<ShortcutModifier[]>([])
  const {
    bindings,
    assignBinding,
    resetBindings,
    setCaptureMode,
    buttonBindings,
    clearButtonBinding,
    resetButtonBindings,
    applyShortcutPreset
  } = useKeyboardShortcuts()

  useEffect(() => {
    const syncPreference = (): void => {
      setMagnifierScrollPreference(getMapMagnifierScrollPreference())
    }
    window.addEventListener(mapMagnifierScrollPreferenceEvent, syncPreference)
    return () => window.removeEventListener(mapMagnifierScrollPreferenceEvent, syncPreference)
  }, [])

  useEffect(() => {
    const openShortcutSettings = (): void => {
      setOpen(true)
      setActivePanel('shortcuts')
      setKeyboardVisible(false)
    }
    window.addEventListener('world-atlas:open-shortcut-settings', openShortcutSettings)
    return () =>
      window.removeEventListener('world-atlas:open-shortcut-settings', openShortcutSettings)
  }, [])

  const closeMenu = (): void => {
    setOpen(false)
    setMenuPinned(false)
    setRecordingAction(null)
    setCaptureMode(false)
  }

  const toggleMenu = (): void => {
    if (open && menuPinned) {
      closeMenu()
    } else {
      setOpen(true)
      setMenuPinned(true)
    }
  }

  useKeyboardShortcut('settings.toggle', toggleMenu, !keyboardVisible)

  useEffect(() => {
    if (!open || keyboardVisible) return

    const closeOnOutsideClick = (event: PointerEvent): void => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) {
        closeMenu()
      }
    }
    const closeOnEscape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !recordingAction) closeMenu()
    }

    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open, recordingAction, keyboardVisible])

  const handleSettingsTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const nextPanel = activePanel === 'general' ? 'shortcuts' : 'general'
    setActivePanel(nextPanel)
    window.requestAnimationFrame(() => {
      document.getElementById(`settings-tab-${nextPanel}`)?.focus()
    })
  }

  const beginShortcutCapture = (actionId: KeyboardShortcutActionId): void => {
    pendingModifiersRef.current = []
    setRecordingAction(actionId)
    setCaptureMode(true)
    setShortcutMessage(
      t(
        'Presse une touche, ou combine-la avec un modificateur. Annuler et Effacer sont disponibles à côté.'
      )
    )
  }

  const handleShortcutCapture = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    actionId: KeyboardShortcutActionId
  ): void => {
    if (recordingAction !== actionId || event.key === 'Tab') return
    event.preventDefault()
    event.stopPropagation()
    if (['Meta', 'Control', 'Alt', 'Shift'].includes(event.key)) {
      const modifier = event.key as ShortcutModifier
      if (!pendingModifiersRef.current.includes(modifier)) {
        pendingModifiersRef.current = [...pendingModifiersRef.current, modifier]
      }
      setShortcutMessage(
        t(
          'Relâche cette touche pour l’utiliser seule, ou presse une autre touche pour créer une combinaison.'
        )
      )
      return
    }
    const displaced = assignBinding(actionId, shortcutBindingFromEvent(event.nativeEvent))
    pendingModifiersRef.current = []
    setRecordingAction(null)
    setCaptureMode(false)
    setShortcutMessage(
      displaced.length > 0
        ? t('Raccourci réattribué ; l’ancienne commande n’a plus de raccourci.')
        : t('Raccourci enregistré.')
    )
  }

  const cancelShortcutCapture = (): void => {
    pendingModifiersRef.current = []
    setRecordingAction(null)
    setCaptureMode(false)
    setShortcutMessage(t('Modification annulée.'))
  }

  const handleShortcutModifierRelease = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    actionId: KeyboardShortcutActionId
  ): void => {
    if (recordingAction !== actionId || !['Meta', 'Control', 'Alt', 'Shift'].includes(event.key))
      return
    const modifier = event.key as ShortcutModifier
    if (!pendingModifiersRef.current.includes(modifier)) return
    if (pendingModifiersRef.current.length === 1) {
      const displaced = assignBinding(actionId, { key: modifier, modifiers: [] })
      setRecordingAction(null)
      setCaptureMode(false)
      setShortcutMessage(
        displaced.length > 0
          ? t('Raccourci réattribué ; l’ancienne commande n’a plus de raccourci.')
          : t('Raccourci enregistré.')
      )
    }
    pendingModifiersRef.current = pendingModifiersRef.current.filter((item) => item !== modifier)
  }

  const normalizedShortcutSearch = shortcutSearch.trim().toLocaleLowerCase()
  const filteredShortcutActions = keyboardShortcutActions.filter((action) =>
    `${t(action.category)} ${t(action.label)} ${formatShortcutBinding(bindings[action.id], t('Non attribué'))}`
      .toLocaleLowerCase()
      .includes(normalizedShortcutSearch)
  )
  const filteredButtonBindings = buttonBindings.filter((entry) =>
    `${entry.label} ${formatShortcutBinding(entry.binding)}`
      .toLocaleLowerCase()
      .includes(normalizedShortcutSearch)
  )
  const selectedPreset = shortcutPresets.find((preset) => preset.name === selectedPresetName)
  const persistPresets = (next: ShortcutPreset[]): boolean => {
    setShortcutPresets(next)
    try {
      localStorage.setItem(shortcutPresetsStorageKey, JSON.stringify(next))
      return true
    } catch {
      setShortcutMessage(t('Impossible d’enregistrer les presets dans le stockage local.'))
      return false
    }
  }
  const saveCurrentShortcutPreset = (): void => {
    const name = presetName.trim()
    if (!name) {
      setShortcutMessage(t('Donne un nom au preset avant de l’enregistrer.'))
      return
    }
    const preset: ShortcutPreset = {
      version: 1,
      name,
      bindings: Object.fromEntries(keyboardShortcutActions.map(({ id }) => [id, bindings[id]])),
      buttonBindings: buttonBindings.map((entry) => ({ ...entry }))
    }
    const next = [...shortcutPresets.filter((saved) => saved.name !== name), preset]
    if (!persistPresets(next)) return
    setPresetName('')
    setSelectedPresetName(name)
    setIsNamingShortcutPreset(false)
    setShortcutMessage(t('Preset de raccourcis enregistré.'))
  }
  const exportShortcutPreset = (): void => {
    if (!selectedPreset) return
    const blob = new Blob([JSON.stringify(selectedPreset, null, 2)], {
      type: 'application/json'
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `world-atlas-raccourcis-${selectedPreset.name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')}.json`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
    setShortcutMessage(t('Preset exporté.'))
  }
  const importShortcutPresetContent = (content: string): void => {
    try {
      const imported = parseShortcutPreset(
        JSON.parse(content) as unknown,
        keyboardShortcutActions.map(({ id }) => id)
      )
      if (!imported) {
        setShortcutMessage(t('Fichier de preset invalide ou incompatible.'))
        return
      }
      const next = [...shortcutPresets.filter((saved) => saved.name !== imported.name), imported]
      if (!persistPresets(next)) return
      setSelectedPresetName(imported.name)
      setPresetName(imported.name)
      setShortcutMessage(t('Preset importé.'))
    } catch {
      setShortcutMessage(t('Fichier de preset invalide ou incompatible.'))
    }
  }
  const importShortcutPreset = async (file: File | undefined): Promise<void> => {
    if (!file) return
    try {
      importShortcutPresetContent(await file.text())
    } catch {
      setShortcutMessage(t('Impossible de lire ce fichier de preset.'))
    }
  }
  const openShortcutPresetPicker = async (): Promise<void> => {
    try {
      const result = await window.api.openShortcutPreset()
      if (!result.canceled) importShortcutPresetContent(result.content)
    } catch {
      setShortcutMessage(t('Impossible d’ouvrir le sélecteur de fichiers.'))
    }
  }
  const allSources = [
    ...new Map([...sourceCatalog, ...profileSources].map((source) => [source.url, source])).values()
  ]
  const profileOnlySources = profileSources.filter(
    (source) => !sourceCatalog.some((catalogEntry) => catalogEntry.url === source.url)
  )
  const matchesSourceSearch = (source: SourceCatalogEntry): boolean =>
    `${source.name} ${source.usage} ${source.url} ${source.license ?? ''} ${source.note ?? ''}`
      .toLocaleLowerCase()
      .includes(sourceSearch.trim().toLocaleLowerCase())
  const filteredCatalog = sourceCatalog.filter(matchesSourceSearch)
  const filteredProfileSources = profileOnlySources.filter(matchesSourceSearch)

  const toggleSources = (): void => {
    if (sourcesExpanded) {
      setSourcesExpanded(false)
      return
    }
    setSourcesExpanded(true)
    if (profileSources.length > 0) return
    setProfileSources(getBundledSourceCitations())
  }

  if (typeof document === 'undefined') return null

  const menu = (
    <div
      className={`settings-menu-root${floating ? ' is-floating' : ''}`}
      ref={menuRef}
      onMouseLeave={() => {
        if (!menuPinned) setOpen(false)
      }}
    >
      {floating && (
        <div className="settings-menu-status" role="status">
          <span className="status-dot" aria-hidden="true" />
          <span className="status-text">{t('Application locale')}</span>
        </div>
      )}
      <button
        className={`settings-menu-trigger${open ? ' is-open' : ''}`}
        type="button"
        data-shortcut-action="settings.toggle"
        aria-label={t('Paramètres')}
        aria-expanded={open}
        aria-controls="global-settings-menu"
        title={t('Paramètres')}
        onMouseEnter={() => {
          if (!menuPinned) setOpen(true)
        }}
        onClick={toggleMenu}
      >
        <svg viewBox="0 0 24 24" fillRule="evenodd" aria-hidden="true">
          <path d="M19.14 12.94a7.8 7.8 0 0 0 .06-.94 7.8 7.8 0 0 0-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.2 7.2 0 0 0-1.63-.94l-.36-2.54a.49.49 0 0 0-.49-.42h-3.84a.49.49 0 0 0-.49.42L9.21 5.3a7.2 7.2 0 0 0-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.67 8.82a.5.5 0 0 0 .12.64l2.03 1.58a7.8 7.8 0 0 0-.06.96 7.8 7.8 0 0 0 .06.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32a.5.5 0 0 0 .6.22l2.39-.96c.5.39 1.05.7 1.63.94l.36 2.54c.03.24.24.42.49.42h3.84c.25 0 .46-.18.49-.42l.36-2.54a7.2 7.2 0 0 0 1.63-.94l2.39.96a.5.5 0 0 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58ZM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z" />
        </svg>
      </button>
      {open && (
        <section
          className={`settings-menu-popover${activePanel === 'shortcuts' ? ' is-shortcuts' : ''}`}
          id="global-settings-menu"
          aria-label={t('Paramètres')}
        >
          <h2>{activePanel === 'shortcuts' ? t('Raccourcis clavier') : t('Paramètres')}</h2>
          <div
            className="settings-menu-tabs"
            role="tablist"
            aria-label={t('Catégories de paramètres')}
          >
            <button
              id="settings-tab-general"
              type="button"
              role="tab"
              aria-selected={activePanel === 'general'}
              aria-controls="settings-panel-general"
              onClick={() => setActivePanel('general')}
              onKeyDown={handleSettingsTabKeyDown}
            >
              {t('Général')}
            </button>
            <button
              id="settings-tab-shortcuts"
              type="button"
              role="tab"
              aria-selected={activePanel === 'shortcuts'}
              aria-controls="settings-panel-shortcuts"
              onClick={() => setActivePanel('shortcuts')}
              onKeyDown={handleSettingsTabKeyDown}
            >
              {t('Raccourcis clavier')}
            </button>
          </div>
          {activePanel === 'general' ? (
            <div id="settings-panel-general" role="tabpanel" aria-labelledby="settings-tab-general">
              <label className="settings-language-field">
                <span>{t('Langue')}</span>
                <select
                  value={language}
                  onChange={(event) => setLanguage(event.target.value as typeof language)}
                  aria-label={t('Modifier la langue du logiciel')}
                >
                  <option value="fr">Français</option>
                  <option value="en">English</option>
                  <option value="es">Español</option>
                </select>
              </label>
              <label className="settings-language-field">
                <span>{t('Sens de défilement de la loupe')}</span>
                <select
                  value={magnifierScrollPreference}
                  onChange={(event) => {
                    const preference = event.target.value as typeof magnifierScrollPreference
                    setMagnifierScrollPreference(preference)
                    saveMapMagnifierScrollPreference(preference)
                  }}
                  aria-label={t('Choisir le sens de défilement de la loupe')}
                >
                  <option value="natural">{t('Naturel')}</option>
                  <option value="inverted">{t('Inversé')}</option>
                </select>
              </label>
              <div className="settings-sources-section">
                <button
                  className="settings-sources-trigger"
                  type="button"
                  aria-expanded={sourcesExpanded}
                  aria-controls="settings-sources-list"
                  onClick={toggleSources}
                >
                  <span>{t('Sources')}</span>
                  <span aria-hidden="true">{sourcesExpanded ? '−' : '+'}</span>
                </button>
                {sourcesExpanded && (
                  <div className="settings-sources-list" id="settings-sources-list">
                    <input
                      className="settings-sources-search"
                      type="search"
                      value={sourceSearch}
                      onChange={(event) => setSourceSearch(event.target.value)}
                      placeholder={t('Rechercher une source…')}
                      aria-label={t('Rechercher une source')}
                    />
                    <p className="settings-sources-count">
                      {t('Sources intégrées et références des fiches')} ({allSources.length})
                    </p>
                    {filteredCatalog.length > 0 && (
                      <h3 className="settings-sources-group-title">
                        {t('Sources des jeux de données')}
                      </h3>
                    )}
                    {filteredCatalog.map((source) => (
                      <article className="settings-source-entry" key={`${source.id}-${source.url}`}>
                        <a href={source.url} target="_blank" rel="noreferrer">
                          {source.name}
                        </a>
                        <p>{source.usage}</p>
                        {source.license && (
                          <p className="settings-source-license">{source.license}</p>
                        )}
                        {source.note && <p className="settings-source-note">{source.note}</p>}
                      </article>
                    ))}
                    {filteredProfileSources.length > 0 && (
                      <h3 className="settings-sources-group-title">
                        {t('Citations des fiches pays et territoires')}
                      </h3>
                    )}
                    {filteredProfileSources.map((source) => (
                      <article className="settings-source-entry" key={`${source.id}-${source.url}`}>
                        <a href={source.url} target="_blank" rel="noreferrer">
                          {source.name}
                        </a>
                        <p>{source.usage}</p>
                        {source.license && (
                          <p className="settings-source-license">{source.license}</p>
                        )}
                        {source.note && <p className="settings-source-note">{source.note}</p>}
                      </article>
                    ))}
                    {filteredCatalog.length + filteredProfileSources.length === 0 && (
                      <p className="settings-sources-count">{t('Aucune source correspondante.')}</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div
              className="settings-shortcuts-panel"
              id="settings-panel-shortcuts"
              role="tabpanel"
              aria-labelledby="settings-tab-shortcuts"
            >
              <p className="settings-shortcuts-help">
                {t(
                  'Tabulation parcourt les commandes ; Entrée ou Espace les active. Dans une liste, utilise les flèches puis Entrée.'
                )}
                <br />
                {t(
                  'Sélectionne un raccourci au clavier, puis presse une touche ou une combinaison. Maj seule fonctionne aussi ; Tabulation permet d’annuler une capture.'
                )}
              </p>
              <section
                className="settings-shortcut-presets"
                aria-label={t('Presets de raccourcis')}
              >
                <h3>{t('Presets de raccourcis')}</h3>
                {isNamingShortcutPreset ? (
                  <form
                    className="settings-shortcut-presets-save"
                    onSubmit={(event) => {
                      event.preventDefault()
                      saveCurrentShortcutPreset()
                    }}
                  >
                    <input
                      ref={presetNameInput}
                      type="text"
                      maxLength={80}
                      value={presetName}
                      onChange={(event) => setPresetName(event.target.value)}
                      placeholder={t('Nom du preset')}
                      aria-label={t('Nom du preset')}
                    />
                    <button type="submit">{t('Enregistrer')}</button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNamingShortcutPreset(false)
                        setPresetName('')
                      }}
                    >
                      {t('Annuler')}
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setPresetName('')
                      setIsNamingShortcutPreset(true)
                      window.requestAnimationFrame(() => presetNameInput.current?.focus())
                    }}
                  >
                    {t('Enregistrer la configuration actuelle')}
                  </button>
                )}
                <div className="settings-shortcut-presets-manage">
                  <select
                    value={selectedPresetName}
                    onChange={(event) => setSelectedPresetName(event.target.value)}
                    aria-label={t('Preset enregistré')}
                  >
                    <option value="">{t('Choisir un preset')}</option>
                    {shortcutPresets.map((preset) => (
                      <option key={preset.name} value={preset.name}>
                        {preset.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedPreset}
                    onClick={() => {
                      if (!selectedPreset) return
                      applyShortcutPreset(
                        selectedPreset.bindings as Record<
                          KeyboardShortcutActionId,
                          KeyboardShortcutBinding | null
                        >,
                        selectedPreset.buttonBindings
                      )
                      setShortcutMessage(t('Preset appliqué.'))
                    }}
                  >
                    {t('Appliquer')}
                  </button>
                  <button type="button" disabled={!selectedPreset} onClick={exportShortcutPreset}>
                    {t('Exporter')}
                  </button>
                  <div
                    className={`settings-shortcut-import-drop${isPresetDragOver ? ' is-drag-over' : ''}`}
                    onDragEnter={(event) => {
                      if (!Array.from(event.dataTransfer.types).includes('Files')) return
                      event.preventDefault()
                      presetDragDepthRef.current += 1
                      setIsPresetDragOver(true)
                    }}
                    onDragOver={(event) => {
                      if (!Array.from(event.dataTransfer.types).includes('Files')) return
                      event.preventDefault()
                      event.dataTransfer.dropEffect = 'copy'
                    }}
                    onDragLeave={(event) => {
                      if (!Array.from(event.dataTransfer.types).includes('Files')) return
                      presetDragDepthRef.current = Math.max(0, presetDragDepthRef.current - 1)
                      if (presetDragDepthRef.current === 0) {
                        setIsPresetDragOver(false)
                      }
                    }}
                    onDrop={(event) => {
                      if (!Array.from(event.dataTransfer.types).includes('Files')) return
                      event.preventDefault()
                      presetDragDepthRef.current = 0
                      setIsPresetDragOver(false)
                      void importShortcutPreset(event.dataTransfer.files[0])
                    }}
                  >
                    <button
                      className="settings-shortcut-import-button"
                      type="button"
                      onClick={() => void openShortcutPresetPicker()}
                    >
                      {t('Importer')}
                    </button>
                    <span className="settings-shortcut-import-status" aria-live="polite">
                      <span aria-hidden={isPresetDragOver}>
                        {t('Dépose ici un preset JSON, ou clique pour parcourir les fichiers.')}
                      </span>
                      <span aria-hidden={!isPresetDragOver}>{t('Relâcher')}</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!selectedPreset}
                    onClick={() => {
                      if (!selectedPreset) return
                      const next = shortcutPresets.filter(
                        (preset) => preset.name !== selectedPreset.name
                      )
                      if (!persistPresets(next)) return
                      setSelectedPresetName('')
                      setShortcutMessage(t('Preset supprimé.'))
                    }}
                  >
                    {t('Supprimer')}
                  </button>
                </div>
              </section>
              <button
                type="button"
                className="settings-shortcut-board-trigger"
                ref={keyboardTrigger}
                aria-haspopup="dialog"
                onClick={() => {
                  setRecordingAction(null)
                  pendingModifiersRef.current = []
                  setCaptureMode(false)
                  setKeyboardVisible(true)
                }}
              >
                <span aria-hidden="true">⌨</span> {t('Afficher le clavier')}
              </button>
              <input
                className="settings-shortcuts-search"
                type="search"
                value={shortcutSearch}
                onChange={(event) => setShortcutSearch(event.target.value)}
                placeholder={t('Rechercher une commande…')}
                aria-label={t('Rechercher une commande de raccourci')}
              />
              <div className="settings-shortcut-list">
                {filteredShortcutActions.map((action, index) => {
                  const isCapturing = recordingAction === action.id
                  const previousCategory = filteredShortcutActions[index - 1]?.category
                  return (
                    <div className="settings-shortcut-entry" key={action.id}>
                      {action.category !== previousCategory && <h3>{t(action.category)}</h3>}
                      <div className="settings-shortcut-row">
                        <span>{t(action.label)}</span>
                        <button
                          type="button"
                          className={`settings-shortcut-binding${isCapturing ? ' is-recording' : ''}`}
                          aria-pressed={isCapturing}
                          onClick={() => beginShortcutCapture(action.id)}
                          onKeyDown={(event) => handleShortcutCapture(event, action.id)}
                          onKeyUp={(event) => handleShortcutModifierRelease(event, action.id)}
                        >
                          {isCapturing
                            ? t('Appuie sur une touche…')
                            : formatShortcutBinding(bindings[action.id], t('Non attribué'))}
                        </button>
                        {isCapturing ? (
                          <button
                            className="settings-shortcut-action is-cancel"
                            type="button"
                            onClick={cancelShortcutCapture}
                          >
                            {t('Annuler')}
                          </button>
                        ) : (
                          <button
                            className="settings-shortcut-action is-clear"
                            type="button"
                            aria-label={`${t('Effacer le raccourci')} ${t(action.label)}`}
                            title={t('Effacer le raccourci')}
                            onClick={() => {
                              assignBinding(action.id, null)
                              setShortcutMessage(t('Raccourci supprimé.'))
                            }}
                          >
                            ×
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
                {filteredButtonBindings.length > 0 && (
                  <div className="settings-shortcut-entry" key="custom-button-shortcuts">
                    <h3>{t('Boutons personnalisés')}</h3>
                    {filteredButtonBindings.map((entry) => (
                      <div className="settings-shortcut-row" key={entry.signature}>
                        <span>{entry.label}</span>
                        <span className="settings-shortcut-binding is-static">
                          {formatShortcutBinding(entry.binding)}
                        </span>
                        <button
                          className="settings-shortcut-action is-clear"
                          type="button"
                          aria-label={`${t('Effacer le raccourci')} ${entry.label}`}
                          title={t('Effacer le raccourci')}
                          onClick={() => {
                            clearButtonBinding(entry.signature)
                            setShortcutMessage(t('Raccourci supprimé.'))
                          }}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {filteredShortcutActions.length === 0 && filteredButtonBindings.length === 0 && (
                  <p className="settings-shortcuts-empty">{t('Aucune commande correspondante.')}</p>
                )}
              </div>
              <div className="settings-shortcuts-footer">
                <span role="status">{shortcutMessage}</span>
                <button
                  type="button"
                  onClick={() => {
                    resetBindings()
                    resetButtonBindings()
                    setRecordingAction(null)
                    setCaptureMode(false)
                    setShortcutMessage(t('Raccourcis par défaut restaurés.'))
                  }}
                >
                  {t('Restaurer les valeurs par défaut')}
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  )

  return (
    <>
      {floating ? createPortal(menu, document.body) : menu}
      {keyboardVisible &&
        createPortal(
          <ShortcutKeyboardDialog
            onClose={() => {
              setKeyboardVisible(false)
              window.requestAnimationFrame(() => keyboardTrigger.current?.focus())
            }}
          />,
          document.body
        )}
    </>
  )
}
