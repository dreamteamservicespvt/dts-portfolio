import { Clapperboard, Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { VideosTeaser } from '../components/VideoArt'
import { ReelRingHero, shouldPlayRing } from '../components/reelring/ReelRing'
import { AdsStatement } from '../components/reelring/Statement'
import { PriceCards } from '../components/pricecards/PriceCards'
import vc from '../data/video-cats.json'
import { Reveal, SectionHead, useSpotlight, WaButton } from '../components/ui'
import { ComboCard } from '../components/ComboCard'
import { useContent } from '../data/content'
import type { AdSample } from '../data/types'
import { useLang } from '../i18n/lang'
import { useSeo } from '../seo/useSeo'
import NotFound from './NotFound'

export default function Ads() {
  useSeo()
  const { t, lang } = useLang()
  const c = useContent()
  const { pkg } = useParams()
  const nav = useNavigate()
  const loc = useLocation()
  const reduce = Boolean(useReducedMotion())
  const pkgs = c.adPackages
  const found = pkgs.findIndex((p) => p.id === pkg)
  const active = found >= 0 ? found : Math.max(0, pkgs.findIndex((p) => p.popular))
  const st = loc.state as { ui?: boolean; scroll?: boolean } | null
  const deepLink = Boolean(pkg && (!st?.ui || st.scroll))
  // combo offers live at the bottom of this page now (founder 27 Dec; old /offers links redirect here)
  const offer = new URLSearchParams(loc.search).get('offer')
  const toOffers = loc.hash === '#offers' || Boolean(offer)
  useSpotlight(offer && c.combos.some((k) => k.id === offer) ? `combo-${offer}` : toOffers ? 'offers' : undefined, [offer, loc.hash])
  // the loader plays only on a plain /ads visit; a shared /ads/<length> link goes straight to the price
  const [intro] = useState(() => !pkg && !toOffers && shouldPlayRing(reduce))

  useEffect(() => {
    if (!deepLink) return
    const tm = window.setTimeout(() => {
      document.getElementById('prices')?.scrollIntoView({ behavior: st?.scroll && !reduce ? 'smooth' : 'auto', block: 'start' })
      const el = document.getElementById('ad-panel')
      if (!el) return
      el.classList.remove('spotlight')
      void el.offsetWidth
      el.classList.add('spotlight')
    }, 200)
    return () => window.clearTimeout(tm)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deepLink, pkg])

  if (pkg && found < 0) return <NotFound />

  const bulk = (lang === 'te' && c.company.adBulkOffer_te ? c.company.adBulkOffer_te : c.company.adBulkOffer)
    .split(',')
    .map((x) => x.split('=').map((y) => y.trim()))
    .filter((x) => x.length === 2)

  return (
    <>
      <ReelRingHero intro={intro} reduce={reduce} />
      <ScrollCue label={t('ads.scrollPricing')} reduce={reduce} />
      <AdsStatement pkgs={pkgs} videoTotal={vc.total} clientTotal={c.clients.length} from={pkgs.length ? Math.min(...pkgs.map((p) => p.promotional)) : 0} />
      <PriceCards pkgs={pkgs} active={active} onPick={(i) => nav(`/ads/${pkgs[i].id}`, { replace: true, state: { ui: true } })} />

      <section className="container-x pt-20 sm:pt-28">
        <SectionHead title={t('ads.bulkTitle')} align="center" />
        <div className="mx-auto grid max-w-[980px] gap-4 sm:grid-cols-2">
          {bulk.map(([a, b], i) => (
            <Reveal key={i} delay={i * 0.06} className="card flex items-center gap-5 p-6 sm:p-8">
              <span className="bg-grad grid h-16 w-16 shrink-0 place-items-center rounded-[20px] text-white shadow-glow">
                <Clapperboard size={30} aria-hidden />
              </span>
              <div>
                <p className="text-[20px] font-bold">{a}</p>
                <p className="text-grad text-[34px] font-bold leading-tight tracking-[-0.03em]">{b}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="container-x pt-20 sm:pt-28" id="videos">
        <Reveal>
          <VideosTeaser />
        </Reveal>
      </section>
      {c.adSamples.length > 0 && <Samples samples={c.adSamples} />}

      {c.combos.length > 0 && (
        <section className="container-x scroll-mt-20 pt-20 sm:pt-28" id="offers" aria-labelledby="offers-title">
          <SectionHead title={<span id="offers-title">{t('offers.title')}</span>} sub={t('offers.sub')} align="center" />
          <div className="mx-auto grid max-w-[1040px] gap-5 md:grid-cols-2">
            {c.combos.map((k, i) => (
              <Reveal key={k.id} delay={i * 0.06}>
                <ComboCard k={k} highlight={false} />
              </Reveal>
            ))}
          </div>
        </section>
      )}
    </>
  )
}

function youtubeId(url: string) {
  const m = /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{11})/.exec(url)
  return m?.[1]
}

function SampleVideo({ s }: { s: AdSample }) {
  const { tr } = useLang()
  const [play, setPlay] = useState(false)
  const yt = youtubeId(s.videoUrl)
  const title = tr(s, 'title')
  return (
    <figure className="card overflow-hidden">
      <div className="relative aspect-[9/16] bg-black sm:aspect-video">
        {yt ? (
          play ? (
            <iframe className="absolute inset-0 h-full w-full" src={`https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0`} title={title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
          ) : (
            <button type="button" onClick={() => setPlay(true)} className="group absolute inset-0" aria-label={`Play ${title}`}>
              <img src={`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`} alt="" loading="lazy" className="h-full w-full object-cover" />
              <span className="absolute inset-0 grid place-items-center bg-black/20">
                <span className="grid h-16 w-16 place-items-center rounded-full bg-white/90 text-black shadow-lift transition-transform group-hover:scale-105">
                  <Play size={28} className="ml-1" fill="currentColor" />
                </span>
              </span>
            </button>
          )
        ) : (
          <video className="absolute inset-0 h-full w-full object-contain" src={s.videoUrl} controls preload="none" playsInline />
        )}
      </div>
      <figcaption className="p-4 text-[16px] font-semibold">{title}</figcaption>
    </figure>
  )
}

function Samples({ samples }: { samples: AdSample[] }) {
  const { t } = useLang()
  return (
    <section className="container-x pt-20 sm:pt-28" id="samples">
      <SectionHead title={t('ads.samplesTitle')} align="center" />
      {samples.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {samples.map((s) => (
            <SampleVideo key={s.id} s={s} />
          ))}
        </div>
      ) : (
        <Reveal className="mx-auto max-w-[720px]">
          <div className="card relative overflow-hidden p-8 text-center sm:p-12">
            <div aria-hidden className="bg-grad-soft absolute inset-0" />
            <div className="relative mx-auto grid w-fit grid-cols-3 gap-2">
              {[0, 1, 2].map((i) => (
                <span key={i} className="grid h-24 w-16 place-items-center rounded-[14px] bg-surface shadow-card hairline sm:h-28 sm:w-20" style={{ transform: `rotate(${(i - 1) * 6}deg) translateY(${i === 1 ? -6 : 0}px)` }}>
                  <Play size={22} className="text-ink-3" />
                </span>
              ))}
            </div>
            <h3 className="relative mt-7 text-[24px] font-bold tracking-[-0.02em]">{t('ads.samplesEmpty')}</h3>
            <p className="relative mx-auto mt-2 max-w-[38ch] text-[17px] text-ink-2">{t('ads.samplesEmptySub')}</p>
            <WaButton className="relative mt-6" label={t('ads.askSamples')} text="Hi Dream Team Services, please send me sample video ads." />
          </div>
        </Reveal>
      )}
    </section>
  )
}


/** "Scroll for pricing" cue on the first screen (founder 27 Dec); fades once the visitor scrolls, tap jumps to the prices */
function ScrollCue({ label, reduce }: { label: string; reduce: boolean }) {
  const [show, setShow] = useState(true)
  useEffect(() => {
    // stays until the price cards come up on screen, then switches off
    const on = () => {
      const el = document.getElementById('prices')
      setShow(el ? el.getBoundingClientRect().top > window.innerHeight * 0.8 : window.scrollY < window.innerHeight)
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => {
      window.removeEventListener('scroll', on)
      window.removeEventListener('resize', on)
    }
  }, [])
  return (
    <a
      href="#prices"
      data-testid="scroll-pricing"
      aria-hidden={!show}
      tabIndex={show ? 0 : -1}
      onClick={(e) => { e.preventDefault(); document.getElementById('prices')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }) }}
      className={`scroll-cue ${show ? '' : 'is-gone'}`}
    >
      <span className="scroll-cue-mouse" aria-hidden><i /></span>
      <span className="scroll-cue-text">{label}</span>
    </a>
  )
}
