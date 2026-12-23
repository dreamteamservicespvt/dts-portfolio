import '@fontsource/kaushan-script/latin-400.css'
import { useCallback, useMemo, useState, type MouseEvent, type SyntheticEvent } from 'react'
import { Link } from 'react-router-dom'
import type { Client } from '../../data/types'
import { useLang } from '../../i18n/lang'
import { hasAsset, img, logoPath } from '../../lib/img'
import { ClientSheet, type SheetOrigin } from '../clientwheel/ClientSheet'
import '../clientwheel/clientwheel.css'

/**
 * /social "Our CLIENTS" (founder 23 Dec, reference: brush "Our" over a big condensed CLIENTS, bare brand logos).
 * Two endless rows of the real client logos: the top row drifts left, the bottom row drifts right.
 * Tap a logo -> the client popup (logo, name, share, WhatsApp) flies out of it, tinted violet like the page.
 */
const logoOf = (c: Client) => c.logoUrl || logoPath(c.logo) || ''

export function SocialLogos({ clients }: { clients: Client[] }) {
  const { t, tr } = useLang()
  // founder 23 Dec: a logo that fails to load must never show a broken box: retry once, then drop that tile
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set())
  const onImgError = useCallback((slug: string, e: SyntheticEvent<HTMLImageElement>) => {
    const el = e.currentTarget
    if (!el.dataset.retried) {
      el.dataset.retried = '1'
      const src = el.getAttribute('src') || ''
      window.setTimeout(() => { el.src = src + (src.includes('?') ? '&' : '?') + 'r=1' }, 900)
      return
    }
    setFailed((f) => (f.has(slug) ? f : new Set(f).add(slug)))
  }, [])
  const withLogo = useMemo(() => clients.filter((c) => hasAsset(logoOf(c)) && !failed.has(c.slug)), [clients, failed])
  const rows = useMemo(() => {
    const a: Client[] = []
    const b: Client[] = []
    withLogo.forEach((c, i) => (i % 2 ? b : a).push(c))
    return [a, b]
  }, [withLogo])
  const [picked, setPicked] = useState<{ c: Client; origin: SheetOrigin } | null>(null)
  const close = useCallback(() => setPicked(null), [])
  const open = (c: Client, e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    // violet, like the /social page (the sheet tints itself from this hue)
    setPicked({ c, origin: { x: r.left + r.width / 2, y: r.top + r.height / 2, h: 248, s: 46 } })
  }
  if (!withLogo.length) return null

  return (
    <section className="sx-logos" aria-labelledby="sx-logos-h" data-testid="social-logos">
      <h2 id="sx-logos-h" className="sx-logos-h">
        {/* rough painted edge for the script word, like the reference's brush "Our" */}
        <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
          <filter id="sx-brush" x="-10%" y="-20%" width="120%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.7 0.7" numOctaves="2" seed="7" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="3" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
        <span className="sx-logos-our">{t('sx.our')}</span>
        <span className="sx-logos-big">{t('sx.clientsBig')}</span>
      </h2>
      <div className={`sx-marquee ${picked ? 'is-held' : ''}`}>
        {rows.map((row, k) =>
          row.length ? (
            <div key={k} className={`sx-row ${k ? 'to-right' : 'to-left'}`} style={{ '--n': row.length } as React.CSSProperties}>
              {/* the row twice, so the loop never shows a gap; the copy is hidden from screen readers */}
              {[0, 1].map((copy) => (
                <ul key={copy} className="sx-track" aria-hidden={copy === 1 || undefined}>
                  {row.map((c) => (
                    <li key={c.slug}>
                      <button
                        type="button"
                        className={`sx-logo ${c.logoTile === 'dark' ? 'is-dark' : ''}`}
                        onClick={(e) => open(c, e)}
                        tabIndex={copy ? -1 : 0}
                        aria-label={tr(c, 'name')}
                        data-testid={copy ? undefined : `logo-${c.slug}`}
                      >
                        <img src={img(logoOf(c), 360)} alt="" loading="lazy" decoding="async" draggable={false} onError={(e) => onImgError(c.slug, e)} />
                      </button>
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          ) : null,
        )}
      </div>
      <p className="mt-10 text-center">
        <Link to="/clients?s=social" className="btn-ghost">
          {t('clients.title')}
        </Link>
      </p>
      <ClientSheet client={picked?.c ?? null} origin={picked?.origin ?? null} onClose={close} />
    </section>
  )
}
