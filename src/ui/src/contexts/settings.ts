import { createContext } from 'react'

// Types
import type { AppTheme } from '../styles/theme'
import type { Settings, SettingsPatch } from '../types'

export interface SettingsContextValue {
  settings: Settings
  // Applies and saves.
  updateSettings: (patch: SettingsPatch) => void
  // Applies without saving, for live feedback mid-drag; follow with
  // updateSettings to keep the change.
  previewSettings: (patch: SettingsPatch) => void
}

// The theme inside agent cards: the light theme with the user's colors and
// chosen card look, the same in every mode. Null outside SettingsProvider.
export const AgentCardThemeContext = createContext<AppTheme | null>(null)

export const SettingsContext = createContext<SettingsContextValue | null>(null)
