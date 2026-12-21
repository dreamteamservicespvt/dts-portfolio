import { animate, motion, useInView, useReducedMotion } from 'motion/react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { AdPackage } from '../../data/types'
import { useLang } from '../../i18n/lang'
import '@fontsource-variable/fraunces/full.css'
import '@fontsource-variable/fraunces/full-italic.css'
import '@fontsource-variable/bricolage-grotesque'

/**
 * Under the /ads wall: one big mixed-weight line (heavy / light / italic / semibold, upper + lower case) whose words
 * rise into place, then the three real numbers counting up in the same mixed style.
 * Strings are "word|style ; word|style" with style b = black, s = semibold, l = light, i = light italic.
 */
type Tok = { w: string; s: 'b' | 's' | 'l' | 'i' }
const parse = (x: string): Tok[] =>
  x
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const [w, s] = p.split('|')
      return { w: w.trim(), s: ((s || 'l').trim() as Tok['s']) }
    })

function Words({ text, className = '', delay = 0 }: { text: string; className?: string; delay?: number }) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLSpanElement>(null)
  const seen = useInView(ref, { once: true, margin: '0px 0px -12% 0px' })
  return (
    <span ref={ref} className={className}>
      {parse(text).map((t, i) => (
        <Fragment key={i}>
        {i > 0 && ' '}
        <span className="st-mask">
          <motion.span
            className={`st-w st-${t.s}`}
            initial={reduce ? false : { y: '108%', rotate: 4 }}
            animate={seen || reduce ? { y: '0%', rotate: 0 } : undefined}
            transition={{ duration: 0.9, delay: delay + i * 0.07, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {t.w}
          </motion.span>
        </span>
        </Fragment>
      ))}
    </span>
  )
}

function Count({ to, prefix = '', suffix = '', locale = 'en-IN' }: { to: number; prefix?: string; suffix?: string; locale?: string }) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLSpanElement>(null)
  const seen = useInView(ref, { once: true, margin: '0px 0px -10% 0px' })
  const [v, setV] = useState(reduce ? to : 0)
  useEffect(() => {
    if (!seen || reduce) return
    const c = animate(0, to, { duration: 1.8, ease: [0.16, 1, 0.3, 1], onUpdate: (x) => setV(Math.round(x)) })
    return () => c.stop()
  }, [seen, reduce, to])
  return (
    <span ref={ref} className="st-num" aria-label={`${prefix}${to.toLocaleString(locale)}${suffix}`}>
      {prefix && <span className="st-cur">{prefix}</span>}
      <span aria-hidden>{v.toLocaleString(locale)}</span>
      {suffix && <span className="st-cur st-plus" aria-hidden>{suffix}</span>}
    </span>
  )
}

export function AdsStatement({ pkgs, videoTotal, clientTotal, from }: { pkgs: AdPackage[]; videoTotal: number; clientTotal: number; from: number }) {
  const { t, tr } = useLang()
  const reduce = useReducedMotion()
  const stats: { n: number; prefix?: string; suffix?: string; label: string }[] = [
    { n: videoTotal, suffix: '+', label: t('rr.statVideos') },
    { n: clientTotal, suffix: '+', label: t('rr.statClients') },
    { n: from, prefix: '₹', label: t('rr.statFrom') },
  ]
  return (
    <section className="st container-x pt-12 sm:pt-20" data-testid="ads-statement">
      {/* brand row (moved out of the hero so the wall stays clean) */}
      <div className="st-head">
        <span className="st-mark">DTS Ads.</span>
        <nav className="st-nav" aria-label={t('ads.lengths')}>
          {pkgs.map((p) => (
            <Link key={p.id} to={`/ads/${p.id}`} state={{ ui: true, scroll: true }}>
              {tr(p, 'duration')}
            </Link>
          ))}
          <a href="#prices" onClick={(e) => { e.preventDefault(); document.getElementById('prices')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }) }}>
            {t('rr.prices')}
          </a>
          <Link to="/ads/videos">{t('rr.videos')}</Link>
        </nav>
      </div>
      <h1 className="st-line">
        <Words text={t('rr.st')} />
      </h1>
      <motion.div className="st-rule" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }} />
      <dl className="st-stats">
        {stats.map((x, i) => (
          <div key={i} className="st-stat">
            <dt className="sr-only">{parse(x.label).map((p) => p.w).join(' ')}</dt>
            <dd>
              <Count to={x.n} prefix={x.prefix} suffix={x.suffix} />
              <Words text={x.label} className="st-label" delay={0.2 + i * 0.1} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
