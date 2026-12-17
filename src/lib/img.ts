import cmap from '../data/cloudinary-map.json'
import assets from '../data/assets.json'

const MAP = cmap as Record<string, string>
const FILES = new Set((assets as { files: string[] }).files)
const CLOUD = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined)?.trim()

/** true when a local public file was present at build time (or it is a remote URL) */
export function hasAsset(src: string | null | undefined): boolean {
  if (!src) return false
  if (/^https?:\/\//.test(src)) return true
  return FILES.has(src) || src in MAP
}

function withTransform(url: string, w: number): string {
  // https://res.cloudinary.com/<cloud>/image/upload/<rest>
  return url.replace(/\/(image|video)\/upload\/(?!f_auto)/, (_m, kind) => `/${kind}/upload/f_auto,q_auto,c_limit,w_${w}/`)
}

/**
 * Resolve an image source for a given display width.
 * - Cloudinary URL -> add f_auto,q_auto,w_
 * - bare Cloudinary public id (no slash at start, no protocol) -> build the URL
 * - local "/shots/..." path -> Cloudinary copy from cloudinary-map.json if uploaded, else the local file
 */
export function img(src: string, w: number): string {
  if (!src) return ''
  if (src.includes('res.cloudinary.com/')) return withTransform(src, w)
  if (/^https?:\/\//.test(src) || src.startsWith('data:')) return src
  if (!src.startsWith('/')) {
    return CLOUD ? `https://res.cloudinary.com/${CLOUD}/image/upload/f_auto,q_auto,c_limit,w_${w}/${src}` : `/${src}`
  }
  const mapped = MAP[src]
  return mapped ? withTransform(mapped, w) : src
}

export function srcSet(src: string, widths: number[]): string | undefined {
  if (!src) return undefined
  const cloud = src.includes('res.cloudinary.com/') || (src.startsWith('/') && MAP[src]) || (!src.startsWith('/') && !/^https?:/.test(src) && CLOUD)
  if (!cloud) return undefined
  return widths.map((w) => `${img(src, w)} ${w}w`).join(', ')
}

export const shotPath = (slug: string, view: 'desktop' | 'mobile') => `/shots/${slug}-${view}.webp`
export const logoPath = (file: string | null | undefined) => (file ? `/logos/${file}` : '')
