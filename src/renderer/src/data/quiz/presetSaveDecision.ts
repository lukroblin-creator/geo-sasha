export type PresetNameRef = { id: string; name: string }

export type PresetSaveDecision =
  | { action: 'invalid' }
  | { action: 'create' }
  | { action: 'confirm-overwrite'; preset: PresetNameRef }
  | { action: 'overwrite'; preset: PresetNameRef }

export function getPresetSaveDecision(
  name: string,
  presets: readonly PresetNameRef[],
  confirmedPresetId: string | null = null
): PresetSaveDecision {
  const normalizedName = name.trim().toLocaleLowerCase('fr')
  if (!normalizedName) return { action: 'invalid' }

  const matchingPreset = presets.find(
    (preset) => preset.name.trim().toLocaleLowerCase('fr') === normalizedName
  )
  if (!matchingPreset) return { action: 'create' }

  return confirmedPresetId === matchingPreset.id
    ? { action: 'overwrite', preset: matchingPreset }
    : { action: 'confirm-overwrite', preset: matchingPreset }
}
