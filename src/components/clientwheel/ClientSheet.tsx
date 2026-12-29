import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, type Variants } from 'motion/react'
import { ArrowUpRight, Play, Share2, X } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { portal } from '../../lib/portal'
import { useContent } from '../../data/content'
import type { Client, SocialPlatform } from '../../data/types'
import { useLang } from '../../i18n/lang'
import { dict, type StringKey } from '../../i18n/strings'
import { BrandIcon, WhatsAppIcon } from '../../lib/brandIcons'
import { hasAsset, img, logoPath } from '../../lib/img'
import { absUrl, waTo } from '../../lib/site'
import { ShareSheet, useShare } from '../Share'
import { isDarkInk } from './ClientArc'
import { ClientVideoPlayer, clientVideos, PLAYER_ID } from './ClientVideoPlayer'

/** Where the popup flies out from (the tapped card) and the colour of that card. */
export type SheetOrigin = { x: number; y: number; h: number; s: number }
/** Optional account block (/social deck): the real profile screenshot, tap = open the profile. */
export type SheetSocial = { platform: SocialPlatform; url: string; handle: string; shot: string }
const PLATFORM_LABEL: Record<SocialPlatform, string> = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube' }

const EASE = [0.22, 1, 0.36, 1] as const

const initials = (name: string) =>
  name
    .replace(/\(.*?\)/g, '')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

/** Click = a ripple from the pointer, kept as tiny spans that remove themselves. */
function useRipple() {
  const [r, setR] = useState<{ id: number; x: number; y: number }[]>([])
  const seq = useRef(0)
  const add = (e: RPointerEvent<HTMLElement>) => {
    const b = e.currentTarget.getBoundingClientRect()
    const id = ++seq.current
    setR((v) => [...v, { id, x: e.clientX - b.left, y: e.clientY - b.top }])
    window.setTimeout(() => setR((v) => v.filter((x) => x.id !== id)), 700)
  }
  const nodes = r.map((x) => <span key={x.id} aria-hidden className="cs-ripple" style={{ left: x.x, top: x.y }} />)
  return { add, nodes }
}

/** Button that leans a little toward the pointer (desktop mouse only). */
function Magnetic({ children, className = '' }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion()
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const x = useSpring(mx, { stiffness: 260, damping: 18, mass: 0.4 })
  const y = useSpring(my, { stiffness: 260, damping: 18, mass: 0.4 })
  return (
    <motion.div
      className={className}
      style={reduce ? undefined : { x, y }}
      onPointerMove={(e) => {
        if (reduce || e.pointerType !== 'mouse') return
        const b = e.currentTarget.getBoundingClientRect()
        mx.set(((e.clientX - b.left) / b.width - 0.5) * 10)
        my.set(((e.clientY - b.top) / b.height - 0.5) * 8)
      }}
      onPointerLeave={() => {
        mx.set(0)
        my.set(0)
      }}
    >
      {children}
    </motion.div>
  )
}

export function ClientSheet({ client, origin, onClose, social }: { client: Client | null; origin: SheetOrigin | null; onClose: () => void; social?: SheetSocial }) {
  const { t, tr, lang } = useLang()
  const reduce = useReducedMotion()
  const { open: shareOpen, share, close: closeShare } = useShare()
  const [usedShare, setUsedShare] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches)
  const [inkDark, setInkDark] = useState(false)
  const [playing, setPlaying] = useState<number | null>(null)
  const wa = useRipple()
  const sh = useRipple()

  useEffect(() => {
    const m = window.matchMedia('(max-width: 639px)')
    const on = () => setPhone(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])

  // keyboard: Esc closes, Tab stays inside; page does not scroll behind; focus goes back to the card on close
  useEffect(() => {
    if (!client) return
    const back = document.activeElement as HTMLElement | null
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const tm = window.setTimeout(() => panel.current?.focus({ preventScroll: true }), 80)
    const onKey = (e: KeyboardEvent) => {
      if (document.getElementById('share-title') || document.getElementById(PLAYER_ID)) return // the share sheet / player on top handles its own keys
      if (e.key === 'Escape') onClose()
      if (e.key !== 'Tab' || !panel.current) return
      const f = [...panel.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled])')]
      if (!f.length) return
      const a = f[0]!
      const z = f[f.length - 1]!
      if (e.shiftKey && document.activeElement === a) {
        e.preventDefault()
        z.focus()
      } else if (!e.shiftKey && document.activeElement === z) {
        e.preventDefault()
        a.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(tm)
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
      back?.focus?.({ preventScroll: true })
    }
  }, [client, onClose])

  const h = origin?.h ?? 24
  const s = origin?.s ?? 60
  // fly out of the tapped card: start at its centre, small, then spring to the middle of the screen
  const vw = typeof window !== 'undefined' ? window.innerWidth : 0
  const vh = typeof window !== 'undefined' ? window.innerHeight : 0
  const from = origin && !phone ? { x: origin.x - vw / 2, y: origin.y - vh / 2 } : { x: 0, y: 0 }

  const panelV: Variants = reduce
    ? { hidden: { opacity: 0 }, show: { opacity: 1 }, exit: { opacity: 0 } }
    : phone
      ? {
          hidden: { y: '100%' },
          show: { y: 0, transition: { type: 'spring', damping: 30, stiffness: 300, mass: 0.9, staggerChildren: 0.06, delayChildren: 0.12 } },
          exit: { y: '100%', transition: { duration: 0.32, ease: [0.4, 0, 1, 1] } },
        }
      : {
          hidden: { opacity: 0, scale: 0.32, x: from.x, y: from.y, rotateX: 22, filter: 'blur(10px)' },
          show: {
            opacity: 1,
            scale: 1,
            x: 0,
            y: 0,
            rotateX: 0,
            filter: 'blur(0px)',
            transition: { type: 'spring', stiffness: 230, damping: 24, mass: 0.9, staggerChildren: 0.065, delayChildren: 0.16, filter: { duration: 0.35 }, opacity: { duration: 0.25 } },
          },
          exit: { opacity: 0, scale: 0.92, y: 24, filter: 'blur(6px)', transition: { duration: 0.24, ease: [0.4, 0, 1, 1] } },
        }
  const itemV: Variants = reduce
    ? { hidden: { opacity: 0 }, show: { opacity: 1 } }
    : { hidden: { opacity: 0, y: 18, filter: 'blur(6px)' }, show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.6, ease: EASE } } }
  const logoV: Variants = reduce
    ? { hidden: { opacity: 0 }, show: { opacity: 1 } }
    : { hidden: { opacity: 0, scale: 0.4, rotate: -14 }, show: { opacity: 1, scale: 1, rotate: 0, transition: { type: 'spring', stiffness: 320, damping: 15, mass: 0.8 } } }
  const wordV: Variants = reduce ? { hidden: { opacity: 0 }, show: { opacity: 1 } } : { hidden: { y: '110%' }, show: { y: '0%', transition: { duration: 0.7, ease: EASE } } }

  // a new client (or the popup closing) never keeps the old player open
  useEffect(() => setPlaying(null), [client])

  const c = client
  const videos = clientVideos(c, useContent().hiddenVideos)
  const logo = c ? c.logoUrl || logoPath(c.logo) : ''
  const hasLogo = !!logo && hasAsset(logo)
  const name = c ? tr(c, 'name') : ''
  const path = c ? `/clients/${c.slug}` : ''
  const servicesEn = c ? c.services.map((x) => dict.en[`svc.${x}` as StringKey]).join(', ') : ''
  const servicesShown = c ? c.services.map((x) => t(`svc.${x}` as StringKey)) : []
  const kind = c ? tr(c, 'kind') : ''
  const city = c ? tr(c, 'city') : ''
  const waText = c ? `Hi Dream Team Services, I saw your work for ${c.name}:\n${absUrl(path)}\n\nI want the same (${servicesEn}) for my business.` : ''

  return portal(
    <>
      <AnimatePresence>
        {c && (
          <motion.div key="cs" className="cs-root" initial="hidden" animate="show" exit="exit" style={{ '--h': h, '--s': `${s}%` } as React.CSSProperties}>
            <motion.button
              type="button"
              aria-label={t('share.close')}
              className="cs-backdrop"
              variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.35 } }, exit: { opacity: 0, transition: { duration: 0.25 } } }}
              onClick={onClose}
            />
            <motion.div
              ref={panel}
              role="dialog"
              aria-modal="true"
              aria-labelledby="cs-name"
              className={`cs-panel ${social ? 'has-social' : ''}`}
              variants={panelV}
              data-testid="client-sheet"
              tabIndex={-1}
              drag={phone && !reduce ? 'y' : false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 110 || info.velocity.y > 600) onClose()
              }}
            >
              <span aria-hidden className="cs-glow" />
              <span aria-hidden className="cs-grain" />
              <span aria-hidden className="cs-handle" />
              <motion.button type="button" onClick={onClose} className="cs-close" aria-label={t('share.close')} variants={itemV} whileTap={{ scale: 0.9 }}>
                <X size={19} strokeWidth={2.4} />
              </motion.button>

              {hasLogo ? (
                // bare PNG logo, no box (founder 21 Dec); dark-ink logos get a soft light aura
                <motion.div className={`cs-logo-bare ${inkDark ? 'is-ink-dark' : ''}`} variants={logoV}>
                  <span aria-hidden className="cs-halo" />
                  <img src={img(logo, 480)} alt={`${c.name} logo`} decoding="async" onLoad={(e) => setInkDark(isDarkInk(e.currentTarget))} />
                </motion.div>
              ) : (
                <motion.div className="cs-logo-wrap" variants={logoV}>
                  <span aria-hidden className="cs-ring" />
                  <span aria-hidden className="cs-halo" />
                  <span className="cs-logo">
                    <span aria-hidden>{initials(c.name)}</span>
                  </span>
                </motion.div>
              )}

              <h2 id="cs-name" className="cs-name" lang={lang}>
                {name.split(' ').map((w, i) => (
                  <span key={i} className="cs-word">
                    <motion.span variants={wordV} className="inline-block">
                      {w}
                    </motion.span>
                  </span>
                ))}
              </h2>

              {(kind || city) && (
                <motion.p className="cs-kind" variants={itemV}>
                  {[kind, city].filter(Boolean).join(' · ')}
                </motion.p>
              )}

              {social && (
                <motion.a href={social.url} target="_blank" rel="noopener noreferrer" className="cs-social" variants={itemV} data-testid="open-profile" aria-label={`${t('cs.openOn').replace('{p}', PLATFORM_LABEL[social.platform])}: ${social.handle}`}>
                  {social.shot && hasAsset(social.shot) && (
                    <span className="cs-social-shot">
                      <img src={img(social.shot, 900)} alt={`${c.name} ${PLATFORM_LABEL[social.platform]} profile`} decoding="async" />
                    </span>
                  )}
                  {/* founder 23 Dec: a button, not the link text */}
                  <span className="cs-social-bar">
                    <span className="cs-social-btn">
                      <BrandIcon name={social.platform} size={20} brandColor aria-hidden />
                      {t('cs.openOn').replace('{p}', PLATFORM_LABEL[social.platform])}
                      <ArrowUpRight size={17} strokeWidth={2.4} />
                    </span>
                  </span>
                </motion.a>
              )}

              {servicesShown.length > 0 && !social && (
                <motion.div className="cs-did" variants={itemV}>
                  <span className="cs-did-label">{t('cs.did')}</span>
                  <span className="cs-chips">
                    {servicesShown.map((x) => (
                      <span key={x} className="cs-chip">
                        {x}
                      </span>
                    ))}
                  </span>
                </motion.div>
              )}

              {videos.length > 0 && (
                <motion.div className="cs-play-wrap" variants={itemV}>
                  <button type="button" className="cs-play" onClick={() => setPlaying(0)} data-testid="sheet-play" data-count={videos.length}>
                    <span className="cs-play-disc" aria-hidden>
                      <span className="cs-play-pulse" />
                      <Play size={22} fill="currentColor" strokeWidth={0} />
                    </span>
                    <span className="cs-play-text">
                      <span className="cs-play-label">{t('cs.play')}</span>
                      <span className="cs-play-sub">{videos.length === 1 ? t('cs.oneVideo') : t('cs.nVideos')}{/* founder 23 Dec: no count */}</span>
                    </span>
                  </button>
                </motion.div>
              )}

              <motion.div className="cs-actions" variants={itemV}>
                <Magnetic className="cs-mag">
                  <motion.a
                    href={waTo(waText)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cs-btn cs-btn-wa"
                    whileTap={reduce ? undefined : { scale: 0.95 }}
                    onPointerDown={wa.add}
                    data-testid="sheet-want"
                  >
                    <span aria-hidden className="cs-shine" />
                    <span className="cs-ico">
                      <WhatsAppIcon size={22} />
                    </span>
                    <span className="cs-label">{t('clients.wantSame')}</span>
                    {wa.nodes}
                  </motion.a>
                </Magnetic>
                <Magnetic className="cs-mag">
                  <motion.button
                    type="button"
                    className="cs-btn cs-btn-share"
                    whileTap={reduce ? undefined : { scale: 0.95 }}
                    onPointerDown={sh.add}
                    onClick={() => {
                      setUsedShare(true)
                      void share({ path, title: `${c.name} – ${servicesEn} by Dream Team Services` })
                    }}
                    data-share={path}
                    data-testid="sheet-share"
                  >
                    <span className="cs-ico cs-ico-share">
                      <Share2 size={19} strokeWidth={2.3} />
                    </span>
                    <span className="cs-label">{t('cta.share')}</span>
                    {sh.nodes}
                  </motion.button>
                </Magnetic>
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {c && playing !== null && videos.length > 0 && (
        <ClientVideoPlayer
          client={c}
          videos={videos}
          start={playing}
          onClose={() => {
            setPlaying(null)
            panel.current?.querySelector<HTMLElement>('[data-testid=sheet-play]')?.focus({ preventScroll: true })
          }}
        />
      )}
      {(usedShare || shareOpen) && <ShareSheet item={shareOpen} onClose={closeShare} />}
    </>,
  )
}
