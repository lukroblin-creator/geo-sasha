import type { ButtonShortcutBinding } from './buttonShortcutBindings'
import type { KeyboardShortcutBinding } from './shortcutKeys'
import type { ShortcutModifier } from './shortcutKeys'

export type ShortcutPreset = {
  version: 1
  name: string
  bindings: Record<string, KeyboardShortcutBinding | null>
  buttonBindings: ButtonShortcutBinding[]
}

export const shortcutPresetsStorageKey = 'world-atlas:shortcut-presets:v1'
const modifiers: ShortcutModifier[] = ['Meta', 'Control', 'Alt', 'Shift']

function isBinding(value: unknown): value is KeyboardShortcutBinding {
  if (typeof value !== 'object' || value === null) return false
  const binding = value as Record<string, unknown>
  return (
    typeof binding.key === 'string' &&
    Array.isArray(binding.modifiers) &&
    binding.modifiers.every((modifier) => modifiers.includes(modifier as ShortcutModifier)) &&
    (binding.code === undefined || typeof binding.code === 'string')
  )
}

export function parseShortcutPreset(
  value: unknown,
  actionIds: readonly string[]
): ShortcutPreset | null {
  if (typeof value !== 'object' || value === null) return null
  const preset = value as Record<string, unknown>
  if (
    preset.version !== 1 ||
    typeof preset.name !== 'string' ||
    !preset.name.trim() ||
    preset.name.trim().length > 80 ||
    typeof preset.bindings !== 'object' ||
    preset.bindings === null ||
    !Array.isArray(preset.buttonBindings)
  )
    return null

  const bindings = preset.bindings as Record<string, unknown>
  if (
    Object.keys(bindings).length !== actionIds.length ||
    actionIds.some((id) => !(id in bindings) || (bindings[id] !== null && !isBinding(bindings[id])))
  )
    return null

  const seenSignatures = new Set<string>()
  const buttonBindings: ButtonShortcutBinding[] = []
  for (const candidate of preset.buttonBindings) {
    if (typeof candidate !== 'object' || candidate === null) return null
    const entry = candidate as Record<string, unknown>
    if (
      typeof entry.signature !== 'string' ||
      !entry.signature ||
      typeof entry.label !== 'string' ||
      !isBinding(entry.binding) ||
      (entry.targetType !== undefined &&
        entry.targetType !== 'button' &&
        entry.targetType !== 'checkbox') ||
      seenSignatures.has(entry.signature)
    )
      return null
    seenSignatures.add(entry.signature)
    buttonBindings.push({
      signature: entry.signature,
      label: entry.label,
      binding: entry.binding,
      targetType:
        entry.targetType === 'checkbox' || entry.signature.startsWith('checkbox|')
          ? 'checkbox'
          : 'button'
    })
  }

  return {
    version: 1,
    name: preset.name.trim(),
    bindings: Object.fromEntries(
      actionIds.map((id) => [id, bindings[id] as KeyboardShortcutBinding | null])
    ),
    buttonBindings
  }
}

export function readShortcutPresets(actionIds: readonly string[]): ShortcutPreset[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(shortcutPresetsStorageKey) ?? '[]')
    if (!Array.isArray(value)) return []
    return value.flatMap((item) => {
      const preset = parseShortcutPreset(item, actionIds)
      return preset ? [preset] : []
    })
  } catch {
    return []
  }
}
