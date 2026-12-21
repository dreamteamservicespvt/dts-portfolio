import { ChevronLeft, ChevronRight, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Client, Testimonial } from '../../data/types'
import { useLang } from '../../i18n/lang'
import { PLAY_EVENT, posterSrc, useTestimonials, videoSrc } from '../Clients'
import { Reveal, SectionHead } from '../ui'
import './reviewcards.css'

/**
 * Home "Client reviews" (founder 21 Dec): the cards look like the /clients wheel cards (big rounded picture card,
 * frosted tag top-left, name + role + white pill at the bottom) but sit on the plain page: no colour lights or glow.
 * Tap = the card opens up to the full 9:16 video and plays WITH sound (nothing downloads before the tap).
 * Phones only (founder 21 Dec, refs "#CustomerReview" poster + white torn-paper card): "OUR clients story HIGHLIGHTS" title (left), big
 * filled + outlined "REVIEW" words behind, each video sits in a white paper card (purple name, grey role, purple badge).
 * No stars: we hold no rating of DTS from these clients (the 4.0 in the video is the client's own Google rating).
 */
export function ReviewCards({ className = '' }: { className?: string }) {
  const { t } = useLang()
  const list = useTestimonials()
  const rowRef = useRef<HTMLUListElement>(null)
  const [at, setAt] = useState(0)
  // phones: one card per slide; arrows only when there is more than one video (founder 21 Dec)
  const onScroll = () => {
    const el = rowRef.current
    const w = el?.querySelector<HTMLElement>('.rv-item')?.offsetWidth
    if (el && w) setAt(Math.round(el.scrollLeft / w))
  }
  const go = (d: number) => {
    const el = rowRef.current
    if (!el) return
    const w = el.querySelector<HTMLElement>('.rv-item')?.offsetWidth ?? el.clientWidth
    const i = Math.min(list.length - 1, Math.max(0, at + d))
    el.scrollTo({ left: i * w, behavior: 'smooth' })
  }
  if (!list.length) return null
  const many = list.length > 1
  return (
    <section className={`rv-sec container-x ${className}`} aria-labelledby="reviews">
      <div className="rv-bg" aria-hidden>
        <div className="rv-words">
          <span className="rv-word is-fill">REVIEW</span>
          <span className="rv-word">REVIEW</span>
          <span className="rv-word">REVIEW</span>
          <span className="rv-word">REVIEW</span>
          <span className="rv-word">REVIEW</span>
        </div>
      </div>
      <p className="rv-hash" aria-hidden>
        <span className="rv-hl">
          <small>OUR</small>
          <b>clients</b>
          <i />
        </span>
        <span className="rv-hl rv-hl--2">
          <i />
          <b>story</b>
          <small>HIGHLIGHTS</small>
        </span>
      </p>
      <div className="rv-head">
        <SectionHead title={<span id="reviews">{t('reviews.title')}</span>} sub={t('reviews.sub')} />
      </div>
      <div className="rv-slider">
      <ul ref={rowRef} onScroll={onScroll} className={`rv-row no-scrollbar ${list.length === 1 ? 'is-one' : ''}`}>
        {list.map(({ t: item, client }, i) => (
          <Reveal as="li" key={item.id} delay={Math.min(i * 0.06, 0.24)} y={40} className="rv-item">
            <ReviewCard item={item} client={client} />
          </Reveal>
        ))}
      </ul>
      {many && (
        <>
          <button type="button" className="rv-arrow rv-arrow--l press" onClick={() => go(-1)} disabled={at <= 0} aria-label="Previous review">
            <ChevronLeft size={22} aria-hidden />
          </button>
          <button type="button" className="rv-arrow rv-arrow--r press" onClick={() => go(1)} disabled={at >= list.length - 1} aria-label="Next review">
            <ChevronRight size={22} aria-hidden />
          </button>
        </>
      )}
      </div>
      <div className="rv-quote" aria-hidden>
        <i />
        <span>&ldquo;</span>
        <i />
      </div>
    </section>
  )
}

function ReviewCard({ item, client }: { item: Testimonial; client: Pick<Client, 'slug' | 'name'> }) {
  const { t, tr, lang } = useLang()
  const ref = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)
  useEffect(() => {
    const other = (e: Event) => {
      if ((e as CustomEvent).detail !== ref.current) ref.current?.pause()
    }
    window.addEventListener(PLAY_EVENT, other)
    return () => window.removeEventListener(PLAY_EVENT, other)
  }, [])
  const start = () => {
    const v = ref.current
    if (!v) return
    setStarted(true)
    v.muted = false
    // play() inside the tap handler keeps iOS Safari happy (sound allowed after a user gesture)
    void v.play().catch(() => {
      /* the native controls are shown, the user can press play */
    })
  }
  const poster = posterSrc(item, 1080)
  const name = item.person ?? tr(item, 'title')
  return (
    <figure className={`rv-fig ${started ? 'is-on' : ''}`} data-testid="testimonial">
      <span aria-hidden className="rv-paper" />
      <div className={`rv-card ${started ? 'is-on' : ''}`}>
        <video
          ref={ref}
          src={videoSrc(item.videoUrl)}
          poster={poster || undefined}
          preload="none"
          playsInline
          controls={started}
          controlsList="nodownload"
          className="rv-video"
          onPlay={() => {
            setStarted(true)
            window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: ref.current }))
          }}
          aria-label={tr(item, 'title')}
        />
        {!started && (
          <button type="button" onClick={start} className="rv-cover" aria-label={`${t('reviews.play')}: ${name}`} data-testid="testimonial-play">
            {poster ? <img src={poster} alt="" loading="lazy" decoding="async" draggable={false} /> : <span aria-hidden className="rv-blank" />}
            <span aria-hidden className="rv-shade" />
            <span className="rv-tags">
              <span className="rv-tag">{t('clients.withReview')}</span>
              {item.lang === 'te' && <span className="rv-tag rv-tag--te">తెలుగు</span>}
            </span>
            <span className="rv-meta">
              <b>{name}</b>
              {(item.role || item.role_te) && <small>{tr(item, 'role')}</small>}
              <span className="rv-btn">
                <Play size={13} fill="currentColor" aria-hidden /> {t('reviews.play')}
              </span>
            </span>
          </button>
        )}
      </div>
      <div className="rv-note">
        <b>{name},</b>
        {(item.role || item.role_te) && <small>{tr(item, 'role')}</small>}
        <span className="rv-note-row">
          {item.lang === 'te' ? <span className="rv-lang">తెలుగు</span> : <span />}
          <span className="rv-badge">{t('clients.withReview')}</span>
        </span>
      </div>
      <figcaption className="rv-cap">
        <Link to={`/clients/${client.slug}`} className="rv-link press" lang={lang}>
          {client.name} · {t('reviews.viewClient')} <ChevronRight size={16} aria-hidden />
        </Link>
      </figcaption>
    </figure>
  )
}
