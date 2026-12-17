import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useContent } from '../data/content'
import { metaFor } from './meta.js'
import { absUrl } from '../lib/site'
import vc from '../data/video-cats.json'

function setMeta(attr: 'name' | 'property', key: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = value
}

/** Per-route <title>, description, canonical and Open Graph tags. */
export function useSeo(override?: { title?: string; description?: string }) {
  const { pathname } = useLocation()
  const c = useContent()
  useEffect(() => {
    const m = metaFor(c, pathname.replace(/\/+$/, '') || '/', vc) as { path: string; title: string; description: string; image?: string }
    const exact = m.path === (pathname.replace(/\/+$/, '') || '/')
    const title = override?.title ?? (exact ? m.title : 'Dream Team Services')
    const description = override?.description ?? m.description
    document.title = title
    setMeta('name', 'description', description)
    setMeta('property', 'og:title', title)
    setMeta('property', 'og:description', description)
    setMeta('property', 'og:url', absUrl(pathname))
    setMeta('name', 'twitter:title', title)
    setMeta('name', 'twitter:description', description)
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!link) {
      link = document.createElement('link')
      link.rel = 'canonical'
      document.head.appendChild(link)
    }
    link.href = absUrl(pathname === '/' ? '/' : pathname.replace(/\/+$/, ''))
  }, [pathname, c, override?.title, override?.description])
}
