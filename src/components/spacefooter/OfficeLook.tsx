import { useReducedMotion } from 'motion/react'
import { Navigation, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useContent } from '../../data/content'
import { useLang } from '../../i18n/lang'

/*
 * "Look around our office": Google's own free embeds (no API key, Google's logo and credits stay as they are).
 * 360 Street View = the panorama on Vishnalayam Street right in front of our gate (pano found 23 Dec 2026,
 * heading 175 faces the building); Satellite = Google's sharp imagery with our real listing pin.
 * Opens as a circle from the point that was tapped (the footer's street window, see SpaceFooter.tsx).
 */
const PANO = { id: '92iXSERhW2vXmnnTMB5_Jw', lat: 16.9389213, lng: 82.2331124, heading: 175, pitch: 6 }
const PLACE = { id: '0x3a382733579e1d35%3A0xa12a340e55db667b', name: 'The%20Dream%20Team%20Services%20Inc', lat: 16.9388698, lng: 82.2330859 }
export const STREET = `https://www.google.com/maps/embed?pb=!4v1734940000000!6m8!1m7!1s${PANO.id}!2m2!1d${PANO.lat}!2d${PANO.lng}!3f${PANO.heading}!4f${PANO.pitch}!5f0.7820865974627469`
/** d = how much ground the view spans (Google's own unit, about metres: smaller = closer) */
export const satSrc = (hl: string, d = 320) =>
  `https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d${d}!2d${PLACE.lng}!3d${PLACE.lat}!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s${PLACE.id}!2s${PLACE.name}!5e1!3m2!1s${hl}!2sin!4v1734940000000!5m2!1s${hl}!2sin`

export type LookTab = 'street' | 'sat'
type Tab = LookTab
const TABS: Tab[] = ['street', 'sat']

export function OfficeLook({ from, tab: first = 'street', directions, onClose }: { from: { x: number; y: number }; tab?: Tab; directions: string; onClose: () => void }) {
  const { t, lang } = useLang()
  const co = useContent().company
  const reduce = useReducedMotion()
  const [tab, setTab] = useState<Tab>(first)
  const [seen, setSeen] = useState<Record<Tab, boolean>>({ street: first === 'street', sat: first === 'sat' })
  const [ready, setReady] = useState<Record<Tab, boolean>>({ street: false, sat: false })
  const root = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const closing = useRef(false)
  const shut = `circle(0px at ${from.x}px ${from.y}px)`
  const full = `circle(150% at ${from.x}px ${from.y}px)`

  const close = () => {
    const el = root.current
    if (closing.current) return
    closing.current = true
    if (!el || reduce || !el.animate) return onClose()
    const a = el.animate([{ clipPath: full }, { clipPath: shut }], { duration: 420, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' })
    a.onfinish = () => onClose()
  }
  const closeRef = useRef(close)
  closeRef.current = close

  // open: a circle grows out of the tapped button / pin
  useLayoutEffect(() => {
    const el = root.current
    if (!el || reduce || !el.animate) return
    el.animate([{ clipPath: shut }, { clipPath: full }], { duration: 620, easing: 'cubic-bezier(.7,0,.2,1)' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Esc, focus trap, scroll lock, focus back to what opened it
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    const html = document.documentElement
    const prev = html.style.overflow
    html.style.overflow = 'hidden'
    const raf = requestAnimationFrame(() => closeBtn.current?.focus({ preventScroll: true }))
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        return closeRef.current()
      }
      if (e.key !== 'Tab') return
      const f = Array.from(root.current?.querySelectorAll<HTMLElement>('button, a[href], iframe[tabindex="0"]') ?? []).filter((x) => x.offsetParent !== null)
      if (!f.length) return
      const i = f.indexOf(document.activeElement as HTMLElement)
      if (e.shiftKey && i <= 0) {
        e.preventDefault()
        f[f.length - 1].focus()
      } else if (!e.shiftKey && i === f.length - 1) {
        e.preventDefault()
        f[0].focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('keydown', onKey)
      html.style.overflow = prev
      back?.focus?.({ preventScroll: true })
    }
  }, [])

  const pick = (k: Tab) => {
    setTab(k)
    setSeen((s) => (s[k] ? s : { ...s, [k]: true }))
  }
  const label = (k: Tab) => t(k === 'street' ? 'ft.street' : 'ft.sat')
  const dir = (
    <a className="fs-pill fl-dir" href={directions} target="_blank" rel="noopener noreferrer">
      <Navigation size={14} aria-hidden />
      {t('ft.directions')}
    </a>
  )

  return createPortal(
    <div ref={root} className="fl" role="dialog" aria-modal="true" aria-labelledby="fl-title" data-testid="office-look">
      <div className="fl-bar">
        <div className="fl-head">
          <p className="fl-eyebrow">{co.name}</p>
          <h2 id="fl-title" className="fl-title">
            {t('ft.lookTitle')}
          </h2>
        </div>
        <div className="fl-tabs" role="tablist" aria-label={t('ft.lookTitle')}>
          {TABS.map((k) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => pick(k)} data-testid={`look-${k}`}>
              {label(k)}
            </button>
          ))}
        </div>
        <span className="fl-dir-top">{dir}</span>
        <button ref={closeBtn} type="button" className="fl-close" onClick={close} aria-label={t('share.close')} data-testid="look-close">
          <X size={20} aria-hidden />
        </button>
      </div>
      <div className="fl-view">
        {TABS.map(
          (k) =>
            seen[k] && (
              <iframe
                key={k}
                className={`fl-frame${tab === k ? ' is-on' : ''}${ready[k] ? ' is-ready' : ''}`}
                src={k === 'street' ? STREET : satSrc(lang === 'te' ? 'te' : 'en')}
                title={label(k)}
                allowFullScreen
                referrerPolicy="no-referrer-when-downgrade"
                tabIndex={tab === k ? 0 : -1}
                aria-hidden={tab !== k}
                onLoad={() => setReady((r) => (r[k] ? r : { ...r, [k]: true }))}
              />
            ),
        )}
        {!ready[tab] && (
          <span className="fl-load" role="status">
            <span className="fl-spin" aria-hidden />
            {t('space.loading')}
          </span>
        )}
        {tab === 'street' && ready.street && (
          <span className="fl-hint" aria-hidden>
            {t('ft.lookHint')}
          </span>
        )}
      </div>
      <div className="fl-foot">{dir}</div>
    </div>,
    document.body,
  )
}
