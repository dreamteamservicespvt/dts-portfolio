import { useEffect } from 'react'

/*
  The videos page as an app. There is no button on the page (founder 29 Dec): the browser's own Install (address bar, menu,
  "Add to Home Screen") does it. What gets installed is the page the visitor is on: every business type has its own manifest
  (written by vite.config.ts), so installed from the Food link the app is "DTS Food ads" and opens on the food ads.
*/
export const manifestFor = (slug?: string) => `/app/${slug ?? 'videos'}.webmanifest`

/** While the videos page is open: the manifest of the type on screen, and the page's files kept on the phone (public/sw.js). */
export function useVideosApp(slug?: string) {
  useEffect(() => {
    document.querySelector('link[rel="manifest"]')?.setAttribute('href', manifestFor(slug))
  }, [slug])
  useEffect(() => () => document.querySelector('link[rel="manifest"]')?.setAttribute('href', '/manifest.webmanifest'), [])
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
        reg.active?.postMessage({ keep: [...new Set(['/ads/videos', location.pathname, '/api/videos', ...files])] })
      } catch {
        /* the page works the same without it */
      }
    }, 4000)
    return () => window.clearTimeout(timer)
  }, [])
}
