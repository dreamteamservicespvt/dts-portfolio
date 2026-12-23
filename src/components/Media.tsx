import { useState, type ReactNode } from 'react'
import type { Website } from '../data/types'
import { hasAsset, img, logoPath, shotPath, srcSet } from '../lib/img'

type LogoLike = { name: string; logo?: string | null; logoUrl?: string; logoTile?: 'dark' | 'light' }

export function Logo({ variant = 'full', className = '', alt = 'Dream Team Services' }: { variant?: 'full' | 'mark'; className?: string; alt?: string }) {
  const f = variant === 'full' ? 'logo' : 'mark'
  const [w, h] = variant === 'full' ? [368, 181] : [368, 120]
  return (
    <>
      <img src={`/brand/${f}-on-light.png`} width={w} height={h} alt={alt} className={`logo-on-light dark:hidden ${className}`} decoding="async" />
      <img src={`/brand/${f}-on-dark.png`} width={w} height={h} alt={alt} className={`logo-on-dark hidden dark:block ${className}`} decoding="async" loading="lazy" />
    </>
  )
}

/** Client logo, or a monogram when the logo file is missing. */
export function ClientLogo({ site, size = 44, className = '' }: { site: LogoLike; size?: number; className?: string }) {
  const src = site.logoUrl || logoPath(site.logo)
  const [broken, setBroken] = useState(false)
  const ok = src && hasAsset(src) && !broken
  const initials = site.name
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-[14px] hairline ${ok && site.logoTile === 'dark' ? 'bg-[#111114]' : ok ? 'bg-white' : 'bg-[#1d1d1f] dark:bg-[#f5f5f7]'} ${className}`}
      style={{ width: size, height: size }}
    >
      {ok ? (
        <img src={img(src, size * 3)} alt="" width={size} height={size} loading="lazy" decoding="async" className="h-full w-full object-contain p-1" onError={() => setBroken(true)} />
      ) : (
        <span className="grid h-full w-full place-items-center font-bold tracking-[-0.02em] text-white dark:text-[#1d1d1f]" style={{ fontSize: Math.round(size * 0.36) }} aria-hidden>
          {initials}
        </span>
      )}
    </span>
  )
}

/** Honest fallback when a screenshot is missing: client logo (or DTS logo) on a soft gradient. */
function ShotFallback({ site, compact }: { site?: LogoLike; compact?: boolean }) {
  return (
    <div className="bg-grad-soft relative grid h-full w-full place-items-center bg-surface-2">
      <div className="flex flex-col items-center gap-3 px-4 text-center">
        {site ? <ClientLogo site={site} size={compact ? 52 : 76} className="shadow-card" /> : <Logo variant="mark" className="h-10 w-auto opacity-80" />}
        {site && <p className={`font-semibold text-ink-2 ${compact ? 'text-[12px]' : 'text-[15px]'} line-clamp-2`}>{site.name}</p>}
      </div>
    </div>
  )
}

interface ShotProps {
  src: string
  alt: string
  width: number
  height: number
  sizes: string
  priority?: boolean
  fallbackSite?: LogoLike
  compact?: boolean
}

export function ShotImage({ src, alt, width, height, sizes, priority, fallbackSite, compact }: ShotProps) {
  const [broken, setBroken] = useState(false)
  if (!src || !hasAsset(src) || broken) return <ShotFallback site={fallbackSite} compact={compact} />
  return (
    <img
      src={img(src, width)}
      srcSet={srcSet(src, [Math.round(width / 2), width, Math.min(width * 2, 2400)])}
      sizes={sizes}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? 'eager' : 'lazy'}
      {...({ fetchpriority: priority ? 'high' : 'auto' } as Record<string, string>)}
      decoding="async"
      onError={() => setBroken(true)}
      className="h-full w-full object-cover object-top"
    />
  )
}

/** MacBook-style frame; screen 16:10. */
export function Laptop({ children, className = '', mask = false }: { children: ReactNode; className?: string; mask?: boolean }) {
  return (
    <div className={`relative ${className}`}>
      <div className="relative rounded-[18px] bg-[#1d1d1f] p-[2.2%] pb-[2.6%] shadow-lift ring-1 ring-black/10 dark:ring-white/10">
        <div className="absolute left-1/2 top-[0.9%] h-[0.9%] w-[0.9%] min-h-[4px] min-w-[4px] -translate-x-1/2 rounded-full bg-[#3a3a3c]" />
        <div className={`${mask ? 'clip-round ' : ''}relative aspect-[16/10] overflow-hidden rounded-[8px] bg-black`} style={{ clipPath: 'inset(0 round 8px)' }}>
          {children}
        </div>
      </div>
      <div className="relative mx-auto h-[10px] w-[114%] -translate-x-[6.1%] rounded-b-[16px] rounded-t-[3px] bg-gradient-to-b from-[#d9d9de] to-[#a9a9b0] shadow-[0_14px_24px_-10px_rgb(0_0_0/0.45)] dark:from-[#5a5a60] dark:to-[#2c2c30]">
        <div className="absolute left-1/2 top-0 h-[4px] w-[16%] -translate-x-1/2 rounded-b-[6px] bg-black/15" />
      </div>
    </div>
  )
}

/** iPhone-style frame; screen 9:19.5. */
export function Phone({ children, className = '', mask = false }: { children: ReactNode; className?: string; mask?: boolean }) {
  return (
    <div className={`rounded-[22%/10.5%] bg-[#1d1d1f] p-[3.6%] shadow-lift ring-1 ring-black/15 dark:ring-white/15 ${className}`}>
      <div className={`${mask ? 'clip-round ' : ''}relative aspect-[9/19.5] overflow-hidden rounded-[19%/8.8%] bg-black`} style={{ clipPath: 'inset(0 round 13% / 6%)' }}>
        {children}
        <div className="absolute left-1/2 top-[1.8%] z-10 h-[3.4%] w-[31%] -translate-x-1/2 rounded-full bg-black" />
      </div>
    </div>
  )
}

export const desktopShot = (w: Pick<Website, 'slug' | 'shotDesktop'>) => w.shotDesktop || shotPath(w.slug, 'desktop')
export const mobileShot = (w: Pick<Website, 'slug' | 'shotMobile'>) => w.shotMobile || shotPath(w.slug, 'mobile')
