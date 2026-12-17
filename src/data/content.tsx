import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import raw from './data.json'
import te from './te.json'
import links from './social-links.json'
import { buildContent } from './bundle.js'
import type { Content } from './types'
import { firebaseEnabled } from '../lib/firebase'

export const bundled: Content = buildContent(raw, te, links)
const CACHE_KEY = 'dts.content.v2'

function cached(): Content | null {
  if (!firebaseEnabled) return null
  try {
    const s = localStorage.getItem(CACHE_KEY)
    if (!s) return null
    const c = JSON.parse(s) as Content
    return c && Array.isArray(c.websites) && c.websites.length && Array.isArray(c.clients) ? c : null
  } catch {
    return null
  }
}

const Ctx = createContext<Content>(bundled)

export function ContentProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<Content>(() => cached() ?? bundled)
  useEffect(() => {
    if (!firebaseEnabled) return
    let alive = true
    const start = () => import('./remote')
      .then((m) => m.fetchContent(bundled))
      .then((c) => {
        if (!alive || !c) return
        setContent(c)
        try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)) } catch { /* quota */ }
      })
      .catch(() => { /* keep cached/bundled: the site never shows empty */ })
    // fetch after first paint so Firestore never delays the page
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
    const id = w.requestIdleCallback ? w.requestIdleCallback(start, { timeout: 2500 }) : window.setTimeout(start, 1200)
    return () => { alive = false; void id }
  }, [])
  return <Ctx.Provider value={content}>{children}</Ctx.Provider>
}

export const useContent = () => useContext(Ctx)
