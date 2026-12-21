import { useCallback, useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'
const KEY = 'dts.theme'
/** Founder 21 Dec 2026: dark for everyone, light switched off for now. Set true to bring the light theme + toggle back. */
export const LIGHT_THEME_ENABLED = false

/** Light is the default for every first visit; the visitor's own choice is remembered. */
export function currentTheme(): Theme {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

/** The visitor's chosen theme. On the home page html is forced dark ("space"), so read the saved choice first. */
export function preferredTheme(): Theme {
  if (!LIGHT_THEME_ENABLED) return 'dark'
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'dark' || v === 'light') return v
  } catch { /* private mode */ }
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('space')) return 'light'
  return currentTheme()
}

function apply(t: Theme) {
  const root = document.documentElement
  // the home "space" page stays dark; there the choice only changes theme-aware sections (Websites we built)
  const space = root.classList.contains('space')
  root.classList.toggle('dark', t === 'dark' || space)
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta && !space) meta.content = t === 'dark' ? '#000000' : '#fbfbfd'
  window.dispatchEvent(new CustomEvent('dts:theme', { detail: t }))
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(preferredTheme)
  useEffect(() => {
    const on = (e: Event) => setThemeState((e as CustomEvent<Theme>).detail)
    window.addEventListener('dts:theme', on)
    return () => window.removeEventListener('dts:theme', on)
  }, [])
  const setTheme = useCallback((t: Theme) => {
    try { localStorage.setItem(KEY, t) } catch { /* private mode */ }
    apply(t)
  }, [])
  return { theme, setTheme, toggle: () => setTheme(preferredTheme() === 'dark' ? 'light' : 'dark') }
}
