import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Pointer } from 'lucide-react'
import { WaButton } from '../ui'

type Props = {
  lang: string
  t: { pre: string; head: string[]; sub: string; want: string; prices: string; bill: [string, string][] }
  wa: string
}

/** the last word of the page: a small cinema with our own film poster on its screen (founder, 27 Dec). A hand shows what to tap. */
export default function MiniTheatre({ lang, t, wa }: Props) {
  const ref = useRef<HTMLElement>(null)
  const [lit, setLit] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setLit(e.isIntersecting), { threshold: 0.2 })
    if (ref.current) io.observe(ref.current)
    return () => io.disconnect()
  }, [])
  const hand = (
    <span className="ci-hand" aria-hidden>
      <i />
      <i />
      <Pointer size={40} strokeWidth={1.4} />
    </span>
  )
  return (
    <section ref={ref} className={`ci-mini ${lit ? 'is-lit' : ''}`} id="ci-cta" aria-labelledby="ci-cta-title">
      <div className="ci-mini-room" aria-hidden>
        <i />
        <i />
      </div>
      <div className="ci-mini-screen">
        <img src="/cinematic/poster.webp" srcSet="/cinematic/poster-s.webp 960w, /cinematic/poster.webp 1536w" sizes="(max-width: 700px) 170vw, min(92vw, 1240px)" alt="" loading="lazy" decoding="async" width={1536} height={1024} />
        <div className="ci-poster">
          <p className="ci-poster-pre">{t.pre}</p>
          <h2 id="ci-cta-title" className="ci-display" aria-label={t.head.join(' ')}>
            {t.head.map((l) => (
              <span key={l} aria-hidden>
                {l}
              </span>
            ))}
          </h2>
          <p className="ci-poster-sub">{t.sub}</p>
          <div className="ci-poster-acts">
            <span>
              <WaButton size="lg" text={wa} label={t.want} data-testid="theatre-wa" />
              {hand}
            </span>
            <span>
              <a className="ci-chip" href="/ads" data-testid="theatre-prices">
                {t.prices} <ArrowRight size={17} />
              </a>
              {hand}
            </span>
          </div>
          <dl lang={lang}>
            {t.bill.map(([a, b]) => (
              <div key={a}>
                <dt>{a}</dt>
                <dd>{b}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <img className="ci-mini-row" src="/cinematic/row.webp" alt="" loading="lazy" decoding="async" width={1536} height={501} />
    </section>
  )
}
