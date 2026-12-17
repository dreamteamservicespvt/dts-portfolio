import { useCallback, useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'
const KEY = 'dts.theme'

/** Light is the default for every first visit; the visitor's own choice is remembered. */
export function currentTheme(): Theme {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

function apply(t: Theme) {
  const root = document.documentElement
  root.classList.toggle('dark', t === 'dark')
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta) meta.content = t === 'dark' ? '#000000' : '#fbfbfd'
  window.dispatchEvent(new CustomEvent('dts:theme', { detail: t }))
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(currentTheme)
  useEffect(() => {
    const on = (e: Event) => setThemeState((e as CustomEvent<Theme>).detail)
    window.addEventListener('dts:theme', on)
    return () => window.removeEventListener('dts:theme', on)
  }, [])
  const setTheme = useCallback((t: Theme) => {
    try { localStorage.setItem(KEY, t) } catch { /* private mode */ }
    apply(t)
  }, [])
  return { theme, setTheme, toggle: () => setTheme(currentTheme() === 'dark' ? 'light' : 'dark') }
}
