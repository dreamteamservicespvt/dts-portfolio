/** Base URL for share links: VITE_SITE_URL, else the current origin. */
export function siteUrl(): string {
  const env = (import.meta.env.VITE_SITE_URL as string | undefined)?.trim()
  if (env) return env.replace(/\/+$/, '')
  if (typeof window !== 'undefined') return window.location.origin
  return ''
}
export const absUrl = (path: string) => `${siteUrl()}${path.startsWith('/') ? path : `/${path}`}`

export const WA_NUMBER = '919959935203'
export const PHONE_DISPLAY = '99599 35203'
export const PHONE_TEL = '+919959935203'
/** Google business profile of The Dream Team Services, Kakinada (founder link, 21 Dec 2026): map pin + footer city */
export const DTS_MAP_LINK = 'https://share.google/fgGOBl2LCNzNT9Nvk'

/** wa.me link to DTS with a prefilled message */
export const waTo = (text?: string, number = WA_NUMBER) =>
  `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`
/** wa.me share link (user chooses the contact) */
export const waShare = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`
