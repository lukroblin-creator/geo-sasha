import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '../data/i18n'
import {
  formatShortcutBinding,
  keyboardShortcutActions,
  shortcutBindingFromEvent,
  useKeyboardShortcuts
} from '../data/keyboardShortcuts'
import type {
  KeyboardShortcutActionId,
  KeyboardShortcutBinding,
  ShortcutModifier
} from '../data/keyboardShortcuts'
import {
  buttonShortcutSignature,
  checkboxShortcutLabel,
  checkboxShortcutSignature,
  getShortcutTarget,
  isStandaloneShiftBinding
} from '../data/buttonShortcutBindings'
import { keyboardKeyPair, keyboardRows } from './shortcutKeyboardLayout'

type Target = {
  actionId?: KeyboardShortcutActionId
  signature?: string
  targetType: 'button' | 'checkbox'
  label: string
  rect: DOMRect
}
const modifiers: { id: ShortcutModifier; label: string }[] = [
  { id: 'Meta', label: '⌘' },
  { id: 'Alt', label: '⌥' },
  { id: 'Control', label: '⌃' },
  { id: 'Shift', label: '⇧' }
]

function shortcutAction(value: string | undefined): KeyboardShortcutActionId | undefined {
  return keyboardShortcutActions.find(({ id }) => id === value)?.id
}

export function ButtonShortcutEditor(): React.JSX.Element | null {
  const { t } = useLanguage()
  const {
    bindings,
    assignBinding,
    setCaptureMode,
    buttonBindings,
    assignButtonBinding,
    clearButtonBinding
  } = useKeyboardShortcuts()
  const [target, setTarget] = useState<Target | null>(null)
  const [recording, setRecording] = useState(false)
  const [captured, setCaptured] = useState<KeyboardShortcutBinding | null>(null)
  const [conflictMessage, setConflictMessage] = useState('')
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const [selectedModifiers, setSelectedModifiers] = useState<ShortcutModifier[]>([])
  const closeTimer = useRef<number | null>(null)
  const rHeld = useRef(false)
  const suppressClick = useRef<HTMLButtonElement | HTMLInputElement | null>(null)

  const openFor = (element: HTMLButtonElement | HTMLInputElement, event: MouseEvent): void => {
    const targetType = element instanceof HTMLInputElement ? 'checkbox' : 'button'
    const actionId =
      element instanceof HTMLButtonElement
        ? shortcutAction(element.dataset.shortcutAction)
        : undefined
    const signature = actionId
      ? undefined
      : targetType === 'checkbox'
        ? checkboxShortcutSignature(element as HTMLInputElement)
        : buttonShortcutSignature(element as HTMLButtonElement)
    event.preventDefault()
    const action = keyboardShortcutActions.find(({ id }) => id === actionId)
    const buttonLabel =
      element instanceof HTMLInputElement
        ? checkboxShortcutLabel(element)
        : element.getAttribute('aria-label') || element.title || element.textContent?.trim() || ''
    setTarget({
      actionId,
      signature,
      targetType,
      label: action ? t(action.label) : buttonLabel || t('Bouton'),
      rect: element.getBoundingClientRect()
    })
    setRecording(false)
    setCaptured(null)
    setConflictMessage('')
    setKeyboardOpen(false)
    setSelectedModifiers([])
  }

  useEffect(() => {
    const contextMenu = (event: MouseEvent): void => {
      if (event.target instanceof Element && event.target.closest('[data-button-shortcut-editor]'))
        return
      const target = getShortcutTarget(event.target)
      if (target) openFor(target, event)
    }
    const keyDown = (event: KeyboardEvent): void => {
      if (event.key.toLowerCase() === 'r' && !event.repeat) rHeld.current = true
    }
    const keyUp = (event: KeyboardEvent): void => {
      if (event.key.toLowerCase() === 'r') rHeld.current = false
    }
    const pointerDown = (event: MouseEvent): void => {
      if (!rHeld.current || event.button !== 0) return
      const target = getShortcutTarget(event.target)
      if (target) {
        openFor(target, event)
        suppressClick.current = target
      }
    }
    const suppressShortcutClick = (event: MouseEvent): void => {
      if (!(event.target instanceof Element)) return
      const target = getShortcutTarget(event.target)
      if (target !== suppressClick.current) return
      event.preventDefault()
      event.stopImmediatePropagation()
      suppressClick.current = null
    }
    const blur = (): void => {
      rHeld.current = false
    }
    document.addEventListener('contextmenu', contextMenu)
    document.addEventListener('mousedown', pointerDown, true)
    document.addEventListener('click', suppressShortcutClick, true)
    window.addEventListener('keydown', keyDown, true)
    window.addEventListener('keyup', keyUp, true)
    window.addEventListener('blur', blur)
    return () => {
      document.removeEventListener('contextmenu', contextMenu)
      document.removeEventListener('mousedown', pointerDown, true)
      document.removeEventListener('click', suppressShortcutClick, true)
      window.removeEventListener('keydown', keyDown, true)
      window.removeEventListener('keyup', keyUp, true)
      window.removeEventListener('blur', blur)
    }
  }, [t])

  useEffect(() => {
    if (!target || !recording) return
    setCaptureMode(true)
    const capture = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setRecording(false)
        setCaptured(null)
        return
      }
      if (event.key === 'Tab') return
      if (target.signature && isStandaloneShiftBinding({ key: event.key, modifiers: [] })) {
        event.preventDefault()
        event.stopPropagation()
        setCaptured(null)
        setConflictMessage(t('Maj seule est réservée à la loupe.'))
        setRecording(false)
        return
      }
      if (['Meta', 'Control', 'Alt', 'Shift'].includes(event.key)) {
        const binding = { key: event.key, modifiers: [] }
        setCaptured(binding)
        if (closeTimer.current !== null) window.clearTimeout(closeTimer.current)
        closeTimer.current = window.setTimeout(() => {
          if (target.actionId) assignBinding(target.actionId, binding)
          else if (target.signature) {
            const assigned = assignButtonBinding({
              signature: target.signature,
              label: target.label,
              binding,
              targetType: target.targetType
            })
            if (!assigned) {
              setConflictMessage(t('Cette combinaison est déjà attribuée.'))
              return
            }
          }
          setRecording(false)
          setTarget(null)
        }, 1500)
        return
      }
      event.preventDefault()
      event.stopPropagation()
      const binding = shortcutBindingFromEvent(event)
      setCaptured(binding)
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current)
      closeTimer.current = window.setTimeout(() => {
        if (target.actionId) {
          assignBinding(target.actionId, binding)
        } else if (target.signature) {
          const assigned = assignButtonBinding({
            signature: target.signature,
            label: target.label,
            binding,
            targetType: target.targetType
          })
          if (!assigned) {
            setConflictMessage(t('Cette combinaison est déjà attribuée.'))
            setRecording(false)
            return
          }
        }
        setRecording(false)
        setTarget(null)
      }, 1500)
    }
    window.addEventListener('keydown', capture, true)
    return () => {
      window.removeEventListener('keydown', capture, true)
      setCaptureMode(false)
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current)
    }
  }, [target, recording, assignBinding, assignButtonBinding, setCaptureMode])

  useEffect(() => {
    if (!target) return
    const dismiss = (event: PointerEvent): void => {
      if (event.target instanceof Element && event.target.closest('[data-button-shortcut-editor]'))
        return
      setTarget(null)
      setRecording(false)
      setKeyboardOpen(false)
    }
    const reposition = (): void =>
      setTarget((current) => {
        if (!current) return null
        const element =
          current.targetType === 'checkbox'
            ? [...document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].find(
                (item) => checkboxShortcutSignature(item) === current.signature
              )
            : [...document.querySelectorAll<HTMLButtonElement>('button')].find((item) =>
                current.actionId
                  ? item.dataset.shortcutAction === current.actionId
                  : buttonShortcutSignature(item) === current.signature
              )
        return element ? { ...current, rect: element.getBoundingClientRect() } : current
      })
    window.addEventListener('pointerdown', dismiss, true)
    window.addEventListener('resize', reposition)
    window.addEventListener('scroll', reposition, true)
    return () => {
      window.removeEventListener('pointerdown', dismiss, true)
      window.removeEventListener('resize', reposition)
      window.removeEventListener('scroll', reposition, true)
    }
  }, [target])

  if (!target || typeof document === 'undefined') return null
  const bounds = target.rect
  const style = {
    left: Math.max(8, Math.min(bounds.left + bounds.width / 2 - 100, window.innerWidth - 208)),
    top: Math.max(8, Math.min(bounds.bottom + 8, window.innerHeight - (keyboardOpen ? 340 : 74)))
  }
  const keyCodes = [...new Set(keyboardRows.flat())].filter(
    (code) => !['Tab', 'CapsLock'].includes(code)
  )
  const currentBinding = target.actionId
    ? bindings[target.actionId]
    : (buttonBindings.find((entry) => entry.signature === target.signature)?.binding ?? null)
  const clearCurrentBinding = (): void => {
    if (target.actionId) assignBinding(target.actionId, null)
    else if (target.signature) clearButtonBinding(target.signature)
    setRecording(false)
    setCaptured(null)
    setConflictMessage('')
  }
  const assignVirtualKey = (code: string): void => {
    const [key, shifted] = keyboardKeyPair(code, 'AZERTY')
    const next = {
      key: selectedModifiers.includes('Shift') ? shifted : key,
      modifiers: selectedModifiers,
      code
    }
    if (target.actionId) assignBinding(target.actionId, next)
    else if (target.signature)
      if (
        !assignButtonBinding({
          signature: target.signature,
          label: target.label,
          binding: next,
          targetType: target.targetType
        })
      ) {
        setConflictMessage(t('Cette combinaison est déjà attribuée.'))
        return
      }
    setTarget(null)
  }

  return createPortal(
    <div
      className="button-shortcut-editor"
      data-button-shortcut-editor=""
      style={style}
      role="dialog"
      aria-label={t('Raccourcis')}
    >
      <div className="button-shortcut-editor-title">{target.label}</div>
      {conflictMessage && (
        <div className="button-shortcut-editor-error" role="status">
          {conflictMessage}
        </div>
      )}
      <div className="button-shortcut-editor-controls">
        <button
          type="button"
          className={recording ? 'is-recording' : ''}
          onClick={() => {
            setRecording(true)
            setCaptured(null)
            setConflictMessage('')
          }}
        >
          {recording
            ? captured
              ? formatShortcutBinding(captured)
              : t('Raccourcis')
            : target.actionId
              ? formatShortcutBinding(bindings[target.actionId], t('Raccourcis'))
              : formatShortcutBinding(
                  buttonBindings.find((entry) => entry.signature === target.signature)?.binding ??
                    null,
                  t('Raccourcis')
                )}
        </button>
        {currentBinding && !recording && (
          <button
            type="button"
            className="button-shortcut-clear"
            aria-label={`${t('Effacer le raccourci')} ${target.label}`}
            title={t('Effacer le raccourci')}
            onClick={clearCurrentBinding}
          >
            ×
          </button>
        )}
        <button
          type="button"
          aria-label={t('Afficher le clavier')}
          title={t('Afficher le clavier')}
          onClick={() => setKeyboardOpen((open) => !open)}
        >
          ⌨
        </button>
        <button
          type="button"
          aria-label={t('Ouvrir les paramètres des raccourcis')}
          title={t('Ouvrir les paramètres des raccourcis')}
          onClick={() => {
            window.dispatchEvent(new CustomEvent('world-atlas:open-shortcut-settings'))
            setTarget(null)
          }}
        >
          ⚙
        </button>
      </div>
      {keyboardOpen && (
        <div className="button-shortcut-mini-board">
          <div className="button-shortcut-modifiers">
            {modifiers.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={selectedModifiers.includes(id)}
                onClick={() =>
                  setSelectedModifiers((current) =>
                    current.includes(id)
                      ? current.filter((value) => value !== id)
                      : [...current, id]
                  )
                }
              >
                {label}
              </button>
            ))}
          </div>
          <div className="button-shortcut-keys">
            {keyCodes.map((code) => {
              const [key] = keyboardKeyPair(code, 'AZERTY')
              return (
                <button key={code} type="button" onClick={() => assignVirtualKey(code)} title={key}>
                  {key}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>,
    document.body
  )
}
