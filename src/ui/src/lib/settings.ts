// Types
import type { Settings, SettingsColors, SettingsPatch } from '../types'

// Same merge as engine/settings.ts mergeSettings, so the UI can apply a
// change before the server confirms it: patch fields replace, null removes.
export function mergeSettings(
  current: Settings,
  patch: SettingsPatch,
): Settings {
  const next: Settings = { ...current }

  if (patch.mode === null) delete next.mode
  else if (patch.mode !== undefined) next.mode = patch.mode

  if (patch.cardLook === null) delete next.cardLook
  else if (patch.cardLook !== undefined) next.cardLook = patch.cardLook

  if (patch.colors === null) {
    delete next.colors
  } else if (patch.colors) {
    const colors: SettingsColors = { ...current.colors }
    // Keys come from a typed patch, so they are SettingsColors keys.
    for (const key of Object.keys(patch.colors) as (keyof SettingsColors)[]) {
      const value = patch.colors[key]
      if (value === null) delete colors[key]
      else if (value !== undefined) Object.assign(colors, { [key]: value })
    }
    if (Object.keys(colors).length > 0) next.colors = colors
    else delete next.colors
  }

  for (const key of ['fileListWidth', 'conversationWidth'] as const) {
    const value = patch[key]
    if (value === null) delete next[key]
    else if (value !== undefined) next[key] = value
  }
  return next
}
