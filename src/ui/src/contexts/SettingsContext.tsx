import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { ReactNode } from 'react'
import { ThemeProvider } from 'styled-components'

// Contexts
import { AgentCardThemeContext, SettingsContext } from './settings'
import type { SettingsContextValue } from './settings'

// Utils
import { fetchSettings, patchSettings } from '../lib/api'
import { mergeSettings } from '../lib/settings'
import { applySettings } from '../lib/settingsTheme'

// Styles
import { applyCardLook } from '../styles/cardLooks'
import { darkTheme, theme as lightTheme } from '../styles/theme'

// Types
import type { Settings, SettingsPatch } from '../types'

const DARK_QUERY = '(prefers-color-scheme: dark)'

// matchMedia is missing outside a real browser; treat that as light.
function subscribeToSystemScheme(onChange: () => void): () => void {
  const query = window.matchMedia?.(DARK_QUERY)
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}

function systemPrefersDark(): boolean {
  return window.matchMedia?.(DARK_QUERY).matches ?? false
}

// Themes the app with the user's saved settings: the ones written into the
// page, or else (under Vite dev) fetched once.
// Updates apply immediately and save in the background; a failed save keeps
// the change for this review rather than snapping back.
export function SettingsProvider({ children }: { children: ReactNode }) {
  const [served] = useState(() => window.__DIFFMATE_SETTINGS__)
  const [settings, setSettings] = useState<Settings>(served ?? {})
  // Changes made before the saved settings arrive; replayed over them on
  // load so an early drag or pick isn't snapped back.
  const earlyPatches = useRef<SettingsPatch[] | null>(served ? null : [])

  useEffect(() => {
    if (served) return
    let cancelled = false
    fetchSettings()
      .then((saved) => {
        if (cancelled) return
        const patches = earlyPatches.current ?? []
        earlyPatches.current = null
        setSettings(patches.reduce(mergeSettings, saved))
      })
      .catch(() => {
        // Defaults are fine; the review must not depend on settings.
        earlyPatches.current = null
      })
    return () => {
      cancelled = true
    }
  }, [served])

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      previewSettings: (patch) => {
        earlyPatches.current?.push(patch)
        setSettings((current) => mergeSettings(current, patch))
      },
      updateSettings: (patch) => {
        earlyPatches.current?.push(patch)
        setSettings((current) => mergeSettings(current, patch))
        patchSettings(patch).catch(() => {
          // Kept for this review; just not remembered next time.
        })
      },
    }),
    [settings],
  )
  const systemDark = useSyncExternalStore(
    subscribeToSystemScheme,
    systemPrefersDark,
  )
  const mode = settings.mode ?? 'system'
  const dark = mode === 'system' ? systemDark : mode === 'dark'
  const theme = useMemo(
    () => applySettings(dark ? darkTheme : lightTheme, settings),
    [dark, settings],
  )

  const agentCardTheme = useMemo(
    () =>
      applyCardLook(
        applySettings(lightTheme, settings),
        settings.cardLook ?? 'light',
      ),
    [settings],
  )

  // Native controls and scrollbars follow the mode.
  const scheme = theme.scheme ?? 'light'
  useLayoutEffect(() => {
    document.documentElement.style.setProperty('color-scheme', scheme)
    return () => {
      document.documentElement.style.removeProperty('color-scheme')
    }
  }, [scheme])

  return (
    <SettingsContext.Provider value={value}>
      <AgentCardThemeContext.Provider value={agentCardTheme}>
        <ThemeProvider theme={theme}>{children}</ThemeProvider>
      </AgentCardThemeContext.Provider>
    </SettingsContext.Provider>
  )
}
