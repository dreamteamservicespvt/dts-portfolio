import { Check, Clapperboard, Film, Gift, Layers, Sparkles, Star } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { AdPackage } from '../../data/types'
import { inr } from '../../lib/format'
import { waTo } from '../../lib/site'
import { useLang } from '../../i18n/lang'
import './pricecards.css'

type Kind = 'promotional' | 'cinematic' | 'bulk'
const BULK_N = 5
const BULK_OFF = 0.05

/** Rolling odometer: each digit is a 0-9 column that slides to its value (aria-hidden; the real text sits beside it). */
function Roll({ value }: { value: string }) {
  const chars = value.split('')
  return (
    <span className="pc-roll" aria-hidden>
      {chars.map((ch, i) => {
        const key = chars.length - i // keep columns aligned from the right when the length changes
        if (!/\d/.test(ch)) return <span key={`s${key}`} className="pc-sep">{ch}</span>
        const d = Number(ch)
        return (
          <span key={`d${key}`} className="pc-col">
            <span className="pc-strip" style={{ transform: `translateY(${-d * 10}%)` }}>
              {'0123456789'.split('').map((n) => <span key={n}>{n}</span>)}
            </span>
          </span>
        )
      })}
    </span>
  )
}

const num = (n: number) => inr(n).replace('₹', '')

/** Prices as a lit gallery: lengths pill, three glass cards that draw in as a blueprint, digits roll on change. */
export function PriceCards({ pkgs, active, onPick }: { pkgs: AdPackage[]; active: number; onPick: (i: number) => void }) {
  const { t, tr } = useLang()
  const pkg = pkgs[active]
  const stageRef = useRef<HTMLDivElement>(null)
  const rowRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLDivElement>(null)
  const featRef = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<'idle' | 'wire' | 'fill' | 'done'>('idle')
  const [dims, setDims] = useState({ pill: '', card: '', h: '' })
  const [pick, setPickRaw] = useState<Kind | null>(null)
  const setPick = (k: Kind) => {
    setPickRaw(k)
    const row = rowRef.current
    const card = row?.querySelector<HTMLElement>(`[data-testid="price-${k}"]`)
    if (row && card && row.scrollWidth > row.clientWidth) {
      row.scrollTo({ left: card.offsetLeft - (row.clientWidth - card.offsetWidth) / 2, behavior: 'smooth' })
    }
  }
  const [rolling, setRolling] = useState(false)
  const first = useRef(true)

  // Blueprint intro once the stage scrolls into view (skipped for reduced motion / automation).
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const quiet = window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.webdriver
    if (quiet) { setPhase('done'); return }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      setPhase('wire')
    }, { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useLayoutEffect(() => {
    if (phase !== 'wire') return
    const p = pillRef.current, f = featRef.current
    if (p && f) setDims({ pill: `${p.offsetWidth} × ${p.offsetHeight}`, card: `${f.offsetWidth} × ${f.offsetHeight}`, h: String(f.offsetHeight) })
    const a = window.setTimeout(() => setPhase('fill'), 1100)
    const b = window.setTimeout(() => setPhase('done'), 2600)
    return () => { window.clearTimeout(a); window.clearTimeout(b) }
  }, [phase])

  // Phone: start with the middle card centred, sides peeking (as in the reference).
  useLayoutEffect(() => {
    const row = rowRef.current, f = featRef.current
    if (!row || !f || row.scrollWidth <= row.clientWidth) return
    row.scrollLeft = f.offsetLeft - (row.clientWidth - f.offsetWidth) / 2
  }, [])

  // Motion blur while the digits roll after a length change.
  useEffect(() => {
    if (first.current) { first.current = false; return }
    setRolling(true)
    const tm = window.setTimeout(() => setRolling(false), 650)
    return () => window.clearTimeout(tm)
  }, [active])

  if (!pkg) return null
  const dur = tr(pkg, 'duration')
  const bulkFull = pkg.promotional * BULK_N
  const bulkPrice = Math.round(bulkFull * (1 - BULK_OFF))
  const msg = (k: Kind) =>
    k === 'bulk'
      ? `Hi Dream Team Services, I want ${BULK_N} x ${pkg.duration} video ads (bulk 5% OFF).`
      : `Hi Dream Team Services, I want a ${pkg.duration} ${k} video ad (${inr(pkg[k])}).`

  const cards: { k: Kind; icon: JSX.Element; name: string; sub: string; price: number; was?: number; per: string; note: string; feats: string[] }[] = [
    {
      k: 'promotional', icon: <Sparkles size={17} />, name: t('ads.promotional'), sub: t('pc.promoSub'),
      price: pkg.promotional, per: t('pc.perAd'), note: t('pc.oneAd').replace('{d}', dur),
      feats: [t('pc.fPromo1').replace('{d}', dur), t('ads.promotionalNote'), t('badge.freePoster'), t('pc.fWa')],
    },
    {
      k: 'cinematic', icon: <Film size={17} />, name: t('ads.cinematic'), sub: t('pc.cineSub'),
      price: pkg.cinematic, per: t('pc.perAd'), note: t('pc.oneAd').replace('{d}', dur),
      feats: [t('pc.fCine1').replace('{d}', dur), t('ads.cinematicNote'), t('badge.freePoster'), t('pc.fWa')],
    },
    {
      k: 'bulk', icon: <Layers size={17} />, name: t('pc.bulk'), sub: t('pc.bulkSub'),
      price: bulkPrice, was: bulkFull, per: t('pc.perPack'), note: t('pc.bulkNote').replace('{p}', inr(pkg.promotional)),
      feats: [t('pc.fBulk3').replace('{d}', dur), t('pc.fBulk1'), t('pc.fBulk2'), t('badge.freePoster')],
    },
  ]
  const lit: Kind = pick ?? 'cinematic'

  return (
    <section id="prices" className="pc scroll-mt-16" aria-labelledby="pc-title">
      <div ref={stageRef} className={`pc-stage ${rolling ? 'is-rolling' : ''}`} data-phase={phase}>
        <div className="pc-world" aria-hidden>
          <div className="pc-wall" />
          {[0, 1, 2, 3, 4].map((i) => <span key={i} className={`pc-lamp l${i}`}><i /></span>)}
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`pc-frame f${i}`}><i /></span>
          ))}
          <div className="pc-shelf">
            <span className="o vase" /><span className="o ball" /><span className="o clap"><Clapperboard size={18} /></span>
            <span className="o prism" /><span className="o vase b" /><span className="o ball b" /><span className="o cyl" />
          </div>
          <div className="pc-floor" />
        </div>

        <div className="pc-inner">
          <h2 id="pc-title" className="pc-title">{t('rr.pricesTitle')}</h2>

          <div className="pc-toprow">
            <div ref={pillRef} role="radiogroup" aria-label={t('ads.duration')} className="pc-pill bp" data-dim={dims.pill}>
              {pkgs.map((p, i) => {
                const on = i === active
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => onPick(i)}
                    data-testid={`dur-${p.id}`}
                    className={`pc-seg ${on ? 'on' : ''}`}
                  >
                    {tr(p, 'duration')}
                    {p.popular && <span className="pc-dot" title={t('badge.popular')} />}
                  </button>
                )
              })}
            </div>
            <span className="pc-chip bp"><Gift size={13} aria-hidden /> {t('badge.freePoster')}</span>
          </div>

          <div id="ad-panel" ref={rowRef} className="pc-row" data-dim={dims.card} data-h={dims.h}>
            {cards.map((c, i) => {
              const on = c.k === lit
              const mine = c.k === pick
              return (
                <article
                  key={c.k}
                  ref={c.k === 'cinematic' ? featRef : undefined}
                  className={`pc-card ${on ? 'lit' : ''} ${mine ? 'mine' : ''}`}
                  style={{ ['--i' as string]: i }}
                  data-testid={`price-${c.k}`}
                  onClick={() => setPick(c.k)}
                >
                  {c.k === 'cinematic' || mine ? (
                    <span className={`pc-badge bp ${mine ? 'mine' : ''}`}>
                      {mine ? <Check size={12} strokeWidth={3} aria-hidden /> : <Star size={11} aria-hidden />} {mine ? t('pc.yourPick') : t('pc.richest')}
                    </span>
                  ) : <span className="pc-badge ghost" aria-hidden />}
                  <header className="pc-head">
                    <span className="pc-ico bp" aria-hidden>{c.icon}</span>
                    <span>
                      <span className="pc-name bp">{c.name}</span>
                      <span className="pc-sub bp">{c.sub}</span>
                    </span>
                  </header>
                  <div className="pc-price bp">
                    <span className="pc-cur">₹</span>
                    <Roll value={num(c.price)} />
                    <span className="sr-only">{inr(c.price)}</span>
                    <span className="pc-per">/{c.per}</span>
                    {c.was ? <s className="pc-was">{inr(c.was)}</s> : null}
                  </div>
                  <p className="pc-note bp">{c.note}</p>
                  <ul className="pc-feats">
                    {c.feats.map((f) => (
                      <li key={f} className="bp"><span className="pc-tick" aria-hidden><Check size={11} strokeWidth={3} /></span>{f}</li>
                    ))}
                  </ul>
                  {mine ? (
                    <a className="pc-btn bp go" href={waTo(msg(c.k))} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                      <Check size={15} strokeWidth={3} aria-hidden /> {t('cta.bookThis')}
                    </a>
                  ) : (
                    <button type="button" className="pc-btn bp" onClick={(e) => { e.stopPropagation(); setPick(c.k) }}>
                      {t('pc.choose').replace('{n}', c.name)}
                    </button>
                  )}
                </article>
              )
            })}
          </div>

        </div>
      </div>
    </section>
  )
}
