import { useEffect, useState } from 'react'

/*
  "Install app" for the videos page. Chrome / Edge / Samsung hand us their install window (beforeinstallprompt, caught in
  index.html because it can fire before the app starts). iPhone and the rest have no such window: the button shows the steps.
  The videos page has its own manifest, so the installed app opens on the videos, not on Home.
*/
interface InstallPrompt extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
type W = Window & { __dtsInstall?: InstallPrompt | null }
const KEY = 'dts.installed'

const standalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
const flag = () => {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export type Platform = 'ios' | 'android' | 'desktop'
export function platform(): Platform {
  const ua = navigator.userAgent
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  return /Android/.test(ua) ? 'android' : 'desktop'
}

/** `can` = show the button; `install()` answers 'help' when the browser has no install window of its own. */
export function useInstall() {
  const [can, setCan] = useState(true)
  useEffect(() => {
    const look = () => setCan(!standalone() && (!!(window as W).__dtsInstall || !flag()))
    const done = () => {
      try {
        localStorage.setItem(KEY, '1')
      } catch {
        /* private window */
      }
      ;(window as W).__dtsInstall = null
      look()
    }
    look()
    window.addEventListener('dts:install', look)
    window.addEventListener('appinstalled', done)
    return () => {
      window.removeEventListener('dts:install', look)
      window.removeEventListener('appinstalled', done)
    }
  }, [])
  const install = async (): Promise<'asked' | 'help'> => {
    const ev = (window as W).__dtsInstall
    if (!ev) return 'help'
    ;(window as W).__dtsInstall = null // one use only; the browser sends a new one if the visitor says no
    try {
      await ev.prompt()
      return 'asked'
    } catch {
      return 'help'
    }
  }
  return { can, install }
}

/** While the videos page is open: its own manifest, and its files kept on the phone (public/sw.js). */
export function useVideosApp() {
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
    const set = (href: string) => {
      if (!link || link.getAttribute('href') === href) return
      link.setAttribute('href', href)
      ;(window as W).__dtsInstall = null // that window was for the other app
    }
    set('/videos.webmanifest')
    return () => set('/manifest.webmanifest')
  }, [])
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    const timer = window.setTimeout(async () => {
      try {
        await navigator.serviceWorker.register('/sw.js')
        const reg = await navigator.serviceWorker.ready
        const files = performance
          .getEntriesByType('resource')
          .map((r) => new URL(r.name))
          .filter((u) => u.origin === location.origin && /^\/(assets|fonts|brand|data)\//.test(u.pathname))
          .map((u) => u.pathname)
        reg.active?.postMessage({ keep: [...new Set(['/ads/videos', '/videos.webmanifest', '/api/videos', ...files])] })
      } catch {
        /* the page works the same without it */
      }
    }, 4000)
    return () => window.clearTimeout(timer)
  }, [])
}
