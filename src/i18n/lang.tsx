import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { dict, type StringKey } from './strings'
import type { Lang } from '../data/types'

const KEY = 'dts.lang'
interface Ctx {
  lang: Lang
  setLang: (l: Lang) => void
  t: (k: StringKey) => string
  /** pick a record field in the current language: tr(rec, 'desc') reads desc_te in Telugu when present */
  tr: <T extends object>(rec: T, key: keyof T & string) => string
}
const LangCtx = createContext<Ctx | null>(null)

function initial(): Lang {
  try {
    const s = localStorage.getItem(KEY)
    if (s === 'te' || s === 'en') return s
  } catch { /* private mode */ }
  return 'en'
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial)
  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    try { localStorage.setItem(KEY, l) } catch { /* ignore */ }
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang === 'te' ? 'te' : 'en'
    document.documentElement.dataset.lang = lang
  }, [lang])
  const value = useMemo<Ctx>(() => ({
    lang,
    setLang,
    t: (k) => dict[lang][k] ?? dict.en[k] ?? k,
    tr: (rec, key) => {
      const r = rec as Record<string, unknown>
      if (lang === 'te') {
        const v = r[`${key}_te`]
        if (typeof v === 'string' && v.trim()) return v
      }
      const base = r[key]
      return typeof base === 'string' ? base : ''
    },
  }), [lang, setLang])
  return <LangCtx.Provider value={value}>{children}</LangCtx.Provider>
}

export function useLang() {
  const c = useContext(LangCtx)
  if (!c) throw new Error('useLang outside provider')
  return c
}
