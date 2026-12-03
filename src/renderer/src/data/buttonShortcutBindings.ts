import type { KeyboardShortcutBinding } from './shortcutKeys'

export type ButtonShortcutBinding = {
  signature: string
  label: string
  binding: KeyboardShortcutBinding
  targetType?: 'button' | 'checkbox'
}

export const buttonShortcutStorageKey = 'world-atlas:button-shortcuts:v1'

export function isStandaloneShiftBinding(
  binding: KeyboardShortcutBinding | null | undefined
): boolean {
  return binding?.key === 'Shift' && binding.modifiers.length === 0
}

export function buttonShortcutSignature(button: HTMLButtonElement): string {
  const label = (button.getAttribute('aria-label') || button.title || button.textContent || '')
    .replace(/\s+/g, ' ')
    .trim()
  const owner = button.closest('[aria-label], [id]')
  const ownerLabel = owner?.getAttribute('aria-label') || owner?.id || ''
  const peers = [...(owner ?? button.parentElement ?? document).querySelectorAll('button')].filter(
    (peer) =>
      (peer.getAttribute('aria-label') || peer.title || peer.textContent || '')
        .replace(/\s+/g, ' ')
        .trim() === label
  )
  return `${ownerLabel}|${label}|${Math.max(0, peers.indexOf(button))}`
}

export function checkboxShortcutSignature(input: HTMLInputElement): string {
  const owner = input.closest(
    '[data-map-layer-control-id], .map-layer-manager-row, .map-layer-manager-country-option, [role="group"], fieldset'
  )
  const ownerLabel =
    owner?.getAttribute('data-map-layer-control-id') ||
    owner?.getAttribute('aria-label') ||
    owner?.querySelector('strong')?.textContent?.trim() ||
    owner?.querySelector('.map-layer-manager-country-option span')?.textContent?.trim() ||
    owner?.id ||
    owner?.textContent?.replace(/\s+/g, ' ').trim() ||
    ''
  const peers = [
    ...(owner ?? input.parentElement ?? document).querySelectorAll<HTMLInputElement>(
      'input[type="checkbox"]'
    )
  ]
  return `checkbox|${ownerLabel}|${Math.max(0, peers.indexOf(input))}`
}

export function legacyCheckboxShortcutSignature(input: HTMLInputElement): string {
  const owner = input.closest(
    '[data-map-layer-control-id], .map-layer-manager-row, .map-layer-manager-country-option, [role="group"], fieldset'
  )
  const ownerLabel =
    owner?.getAttribute('aria-label') ||
    owner?.getAttribute('data-map-layer-control-id') ||
    owner?.querySelector('strong')?.textContent?.trim() ||
    owner?.id ||
    ''
  const label = checkboxShortcutLabel(input)
  const peers = [
    ...(owner ?? input.parentElement ?? document).querySelectorAll<HTMLInputElement>(
      'input[type="checkbox"]'
    )
  ].filter((peer) => checkboxShortcutLabel(peer) === label)
  return `checkbox|${ownerLabel}|${label}|${Math.max(0, peers.indexOf(input))}`
}

export function checkboxShortcutLabel(input: HTMLInputElement): string {
  const accessibleName =
    input.getAttribute('aria-label') ||
    input.title ||
    [...(input.labels ?? [])].map((label) => label.textContent ?? '').join(' ')
  return accessibleName.replace(/\s+/g, ' ').trim()
}

export function getShortcutTarget(
  target: EventTarget | null
): HTMLButtonElement | HTMLInputElement | null {
  if (!(target instanceof Element)) return null
  const control = target.closest('button, input[type="checkbox"]')
  if (control instanceof HTMLButtonElement) return control
  if (control instanceof HTMLInputElement && control.type === 'checkbox') return control
  const label = target.closest('label')
  const checkbox = label?.querySelector<HTMLInputElement>('input[type="checkbox"]')
  return checkbox ?? null
}

export function readButtonShortcutBindings(): ButtonShortcutBinding[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(buttonShortcutStorageKey) ?? '[]')
    if (!Array.isArray(stored)) return []
    return stored
      .filter(
        (entry): entry is ButtonShortcutBinding =>
          typeof entry === 'object' &&
          entry !== null &&
          typeof entry.signature === 'string' &&
          typeof entry.label === 'string' &&
          typeof entry.binding?.key === 'string' &&
          Array.isArray(entry.binding.modifiers)
      )
      .map((entry) => ({
        ...entry,
        targetType:
          entry.targetType === 'checkbox' || entry.signature.startsWith('checkbox|')
            ? 'checkbox'
            : 'button'
      }))
  } catch {
    return []
  }
}
