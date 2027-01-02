import { Eye, EyeOff, Loader2, Play, X } from 'lucide-react'
import { animate, AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { portal } from '../../lib/portal'

const SPRING = { type: 'spring', stiffness: 320, damping: 34 } as const

/** A number that counts up to its value (and on to the next one when it changes). */
export function Count({ value, ...rest }: { value: number; 'data-testid'?: string; className?: string }) {
  const el = useRef<HTMLSpanElement>(null)
  const from = useRef(0)
  const reduce = useReducedMotion()
  useEffect(() => {
    const show = (x: number) => el.current && (el.current.textContent = Math.round(x).toLocaleString('en-IN'))
    if (reduce) return void show((from.current = value))
    const a = animate(from.current, value, { duration: 0.9, ease: [0.23, 1, 0.32, 1], onUpdate: (x) => { from.current = x; show(x) } })
    return () => a.stop()
  }, [value, reduce])
  return <span ref={el} {...rest} className={`adm-count ${rest.className ?? ''}`} />
}

/** Opens and closes with its real height. */
export function Fold({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.42, ease: [0.23, 1, 0.32, 1] }} style={{ overflow: 'hidden' }}>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Fan({ ids }: { ids: string[] }) {
  const [a, b, c] = ids
  return (
    <span className="adm-fan" aria-hidden>
      {[b, c, a].map((id, i) => (
        <i key={i}>{id && <img src={`https://drive.google.com/thumbnail?id=${id}&sz=w120`} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />}</i>
      ))}
    </span>
  )
}

const embed = (link: string) => {
  const yt = /v=([\w-]+)/.exec(link)
  return yt ? `https://www.youtube.com/embed/${yt[1]}?autoplay=1&rel=0` : link.replace(/\/view$/, '/preview')
}

/** The video plays here, on top of the page. */
export function Player({ link, name, wide, onClose }: { link: string; name: string; wide: boolean; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    close.current?.focus()
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    document.documentElement.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', key)
      document.documentElement.style.overflow = ''
      back?.focus()
    }
  }, [onClose])
  return portal(
    <motion.div className="fixed inset-0 z-[95] grid place-items-center bg-[rgb(3_3_6/0.94)] p-4" role="dialog" aria-modal="true" aria-label={name} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} onClick={onClose}>
      <motion.div
        className="relative overflow-hidden rounded-[26px] bg-black"
        style={wide ? { width: 'min(94vw, 1100px, calc((100svh - 120px) * 16 / 9))', aspectRatio: '16 / 9' } : { width: 'min(92vw, 460px, calc((100svh - 120px) * 9 / 16))', aspectRatio: '9 / 16' }}
        initial={{ scale: 0.86, y: 40 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.92, y: 24 }}
        transition={SPRING}
        onClick={(e) => e.stopPropagation()}
      >
        <Loader2 className="absolute left-1/2 top-1/2 -ml-3 -mt-3 animate-spin text-white" />
        <iframe src={embed(link)} title={name} allow="autoplay; fullscreen" allowFullScreen className="relative h-full w-full border-0" />
      </motion.div>
      <button ref={close} type="button" className="absolute right-4 top-4 grid h-12 w-12 place-items-center rounded-full bg-white text-black" aria-label="Close" onClick={onClose}>
        <X size={22} />
      </button>
    </motion.div>,
  )
}

export interface V {
  id: string
  name: string
  note: string
  pic: string
  link: string
}

/** Poster + play. `children` sits under the caption (the business type of a synced video). */
export function Poster({ v, i = 0, off = false, wide = false, children, ...rest }: { v: V; i?: number; off?: boolean; wide?: boolean; children?: React.ReactNode; 'data-testid'?: string }) {
  const [play, setPlay] = useState(false)
  const [land, setLand] = useState(false)
  return (
    <li className={`adm-poster ${off ? 'adm-off' : ''}`} style={{ '--i': i } as React.CSSProperties} {...rest}>
      <a
        href={v.link}
        target="_blank"
        rel="noreferrer"
        className="adm-shot"
        aria-label={`Play ${v.name}`}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return
          e.preventDefault()
          setPlay(true)
        }}
      >
        <img src={v.pic} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className={land ? 'is-land' : ''} onLoad={(e) => setLand(e.currentTarget.naturalWidth > e.currentTarget.naturalHeight)} onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
        <span className="adm-play" aria-hidden>
          <Play size={22} fill="currentColor" className="ml-1" />
        </span>
        <span className="adm-cap">
          {off && <span className="mb-1 block text-[13px] font-semibold text-[#ffb4ae]">Not on the website</span>}
          <span className="line-clamp-2 block text-[15px] font-semibold leading-tight text-white">{v.name}</span>
          <span className="mt-1 line-clamp-2 block text-[12.5px] leading-snug text-white/75">{v.note}</span>
        </span>
      </a>
      {children}
      <AnimatePresence>{play && <Player link={v.link} name={v.name} wide={wide || land} onClose={() => setPlay(false)} />}</AnimatePresence>
    </li>
  )
}

export function EyeButton({ hidden, busy, lock, onFlip, showLabel = 'Show', ...rest }: { hidden: boolean; busy: boolean; lock: boolean; onFlip: (hide: boolean) => void; showLabel?: string; 'data-testid'?: string }) {
  return (
    <button type="button" className="adm-eye" disabled={lock} onClick={() => onFlip(!hidden)} {...rest}>
      {busy ? <Loader2 size={17} className="animate-spin" /> : hidden ? <Eye size={17} /> : <EyeOff size={17} />} {hidden ? showLabel : 'Hide'}
    </button>
  )
}

export function VideoCard({ hidden, busy, lock, onFlip, i, wide, ...v }: V & { hidden: boolean; busy: boolean; lock: boolean; onFlip: (hide: boolean) => void; i?: number; wide?: boolean }) {
  return (
    <Poster v={v} i={i} off={hidden} wide={wide} data-testid="video-card">
      <EyeButton hidden={hidden} busy={busy} lock={lock} onFlip={onFlip} />
    </Poster>
  )
}

/** Errors and "Saved", always in view. */
export function Toast({ text, bad = false, ...rest }: { text: string; bad?: boolean; 'data-testid'?: string }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    setShow(!!text)
    const t = window.setTimeout(() => setShow(false), bad ? 9000 : 3200)
    return () => window.clearTimeout(t)
  }, [text, bad])
  return portal(
    <AnimatePresence>
      {show && text && (
        <motion.p
          key={text}
          role={bad ? 'alert' : 'status'}
          className={`fixed left-1/2 top-4 z-[96] w-max max-w-[calc(100vw-32px)] rounded-[22px] px-5 py-3.5 text-[15px] font-semibold shadow-lift ${bad ? 'bg-[#c62f2a] text-white' : 'bg-white text-[#0b0b12]'}`}
          style={{ x: '-50%' }}
          initial={{ opacity: 0, y: -30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={SPRING}
          {...rest}
        >
          {text}
        </motion.p>
      )}
    </AnimatePresence>,
  )
}
