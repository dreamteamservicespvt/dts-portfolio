import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ChevronLeft, ChevronRight, ExternalLink, Loader2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { shown } from '../../lib/pageVideos'
import { portal } from '../../lib/portal'
import type { Client } from '../../data/types'
import raw from '../../data/client-videos.json'
import { useLang } from '../../i18n/lang'

/** One playable video of a client: a Drive ad (preview iframe) or a review mp4 (Cloudinary). */
export type ClientVideo = { kind: 'drive'; id: string } | { kind: 'mp4'; id: string; url: string; poster?: string }

const DRIVE = (raw as { videos: Record<string, string[]> }).videos

/** Reviews first (the client talking), then the ads we made for them. */
export function clientVideos(c: Client | null, hidden?: string[]): ClientVideo[] {
  if (!c) return []
  const reviews: ClientVideo[] = c.testimonials.filter((x) => x.videoUrl).map((x) => ({ kind: 'mp4', id: x.id, url: x.videoUrl, poster: x.poster }))
  return [...reviews, ...shown((DRIVE[c.slug] ?? []).map((id): ClientVideo => ({ kind: 'drive', id })), hidden)]
}

export const PLAYER_ID = 'cs-player'

export function ClientVideoPlayer({ client, videos, start, onClose }: { client: Client; videos: ClientVideo[]; start: number; onClose: () => void }) {
  const { t, tr } = useLang()
  const reduce = useReducedMotion()
  const [i, setI] = useState(start)
  const [loaded, setLoaded] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const v = videos[i]!
  const n = videos.length
  const step = (d: number) => {
    if (n < 2) return
    setLoaded(false)
    setI((x) => (x + d + n) % n)
  }

  useEffect(() => {
    closeBtn.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      } else if (e.key === 'ArrowRight') step(1)
      else if (e.key === 'ArrowLeft') step(-1)
      else if (e.key === 'Tab' && box.current) {
        const f = [...box.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled])')]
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
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, onClose])

  const name = tr(client, 'name')
  const isReview = v.kind === 'mp4'
  const label = isReview ? t('cs.review') : t('cs.ad')

  return portal(
    <AnimatePresence>
      <motion.div
        ref={box}
        key="cvp"
        id={PLAYER_ID}
        role="dialog"
        aria-modal="true"
        aria-label={`${name} – ${label}`}
        className="cvp-root"
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        data-testid="client-player"
        onTouchStart={(e) => (touch.current = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY })}
        onTouchEnd={(e) => {
          const s = touch.current
          if (!s) return
          const dx = e.changedTouches[0]!.clientX - s.x
          const dy = e.changedTouches[0]!.clientY - s.y
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) step(dx < 0 ? 1 : -1)
          else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) onClose()
        }}
      >
        <div className="cvp-top">
          <div className="min-w-0">
            <p className="cvp-name">{name}</p>
            <p className="cvp-sub">
              {label}
              {n > 1 && (
                <span className="tabular-nums">
                  {' '}
                  · {i + 1} / {n}
                </span>
              )}
            </p>
          </div>
          <button ref={closeBtn} type="button" onClick={onClose} aria-label={t('videos.close')} className="cvp-round" data-testid="player-close">
            <X size={22} />
          </button>
        </div>

        <div className="cvp-stage">
          {n > 1 && (
            <button type="button" onClick={() => step(-1)} aria-label={t('videos.prev')} className="cvp-round cvp-side cvp-side-l" data-testid="player-prev">
              <ChevronLeft size={26} />
            </button>
          )}
          <motion.div
            key={v.id}
            className="cvp-frame"
            initial={reduce ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            {!loaded && (
              <span className="cvp-wait" aria-hidden>
                <Loader2 className="animate-spin" size={30} />
              </span>
            )}
            {v.kind === 'drive' ? (
              <iframe
                src={`https://drive.google.com/file/d/${v.id}/preview`}
                title={`${name} – ${label} – Dream Team Services`}
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                allowFullScreen
                onLoad={() => setLoaded(true)}
                data-testid="player-iframe"
              />
            ) : (
              <video src={v.url} poster={v.poster} controls autoPlay playsInline onLoadedData={() => setLoaded(true)} data-testid="player-video" />
            )}
          </motion.div>
          {n > 1 && (
            <button type="button" onClick={() => step(1)} aria-label={t('videos.next')} className="cvp-round cvp-side cvp-side-r" data-testid="player-next">
              <ChevronRight size={26} />
            </button>
          )}
        </div>

        <div className="cvp-bottom">
          {n > 1 && (
            <div className="cvp-dots" aria-hidden>
              {videos.map((x, k) => (
                <span key={x.id} className={k === i ? 'is-on' : ''} />
              ))}
            </div>
          )}
          {v.kind === 'drive' && (
            <a href={`https://drive.google.com/file/d/${v.id}/view`} target="_blank" rel="noopener noreferrer" className="cvp-drive">
              {t('videos.openDrive')} <ExternalLink size={14} />
            </a>
          )}
        </div>
      </motion.div>
    </AnimatePresence>,
  )
}
