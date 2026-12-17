import { AnimatePresence, motion } from 'motion/react'
import { Clapperboard, Film, Gift, Play, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { VideosTeaser } from '../components/VideoArt'
import { PageHero } from '../components/PageHero'
import { ShareButton } from '../components/Share'
import { Reveal, SectionHead, WaButton, useSpotlight } from '../components/ui'
import { useContent } from '../data/content'
import type { AdPackage, AdSample } from '../data/types'
import { useLang } from '../i18n/lang'
import { inr } from '../lib/format'
import { useSeo } from '../seo/useSeo'
import NotFound from './NotFound'

export default function Ads() {
  useSeo()
  const { t, tr, lang } = useLang()
  const c = useContent()
  const { pkg } = useParams()
  const nav = useNavigate()
  const loc = useLocation()
  const pkgs = c.adPackages
  const selected = pkgs.find((p) => p.id === pkg) ?? pkgs.find((p) => p.popular) ?? pkgs[0]
  const fromUi = (loc.state as { ui?: boolean } | null)?.ui
  useSpotlight(pkg && !fromUi ? 'ad-panel' : undefined, [pkg])
  if (pkg && !pkgs.some((p) => p.id === pkg)) return <NotFound />

  const bulk = (lang === 'te' && c.company.adBulkOffer_te ? c.company.adBulkOffer_te : c.company.adBulkOffer)
    .split(',')
    .map((x) => x.split('=').map((y) => y.trim()))
    .filter((x) => x.length === 2)

  return (
    <>
      <PageHero service="ads" title={t('ads.title')} sub={t('ads.sub')} share={{ path: '/ads', title: 'AI Video Ads – Dream Team Services', price: `from ${inr(Math.min(...pkgs.map((p) => p.promotional)))}` }}>
        <span className="badge bg-[rgb(255_64_110/0.1)] py-2 text-[15px] text-[#d0144f] dark:text-[#ff7aa2]">
          <Gift size={17} /> {t('badge.freePoster')}
        </span>
      </PageHero>

      <section className="container-x">
        <div id="ad-panel" className="card mx-auto max-w-[980px] rounded-[36px] p-4 sm:p-8">
          <p className="mb-4 text-center text-[17px] font-semibold text-ink-2">{t('ads.pick')}</p>
          <Segmented
            options={pkgs.map((p) => ({ id: p.id, label: tr(p, 'duration'), badge: p.popular }))}
            value={selected.id}
            onChange={(id) => nav(`/ads/${id}`, { replace: true, state: { ui: true } })}
          />
          <div className="mt-5 grid gap-4 sm:mt-8 md:grid-cols-2">
            <PriceCard pkg={selected} style="promotional" />
            <PriceCard pkg={selected} style="cinematic" />
          </div>
        </div>
      </section>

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
    </>
  )
}

function Segmented({ options, value, onChange }: { options: { id: string; label: string; badge?: boolean }[]; value: string; onChange: (id: string) => void }) {
  const { t } = useLang()
  return (
    <div role="radiogroup" aria-label={t('ads.duration')} className="grid grid-cols-2 gap-1.5 rounded-[26px] bg-surface-2 p-1.5 sm:grid-cols-4">
      {options.map((o) => {
        const on = o.id === value
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            className={`relative min-h-[64px] rounded-[20px] px-3 text-[19px] font-bold transition-colors duration-200 sm:min-h-[72px] sm:text-[21px] ${on ? 'text-ink' : 'text-ink-3 hover:text-ink-2'}`}
            data-testid={`dur-${o.id}`}
          >
            {on && <motion.span layoutId="seg-thumb" className="absolute inset-0 rounded-[20px] bg-surface shadow-card hairline" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
            <span className="relative block leading-tight">{o.label}</span>
            {o.badge && <span className="text-grad relative mt-0.5 block text-[12px] font-bold leading-tight">{t('badge.popular')}</span>}
          </button>
        )
      })}
    </div>
  )
}

function PriceCard({ pkg, style }: { pkg: AdPackage; style: 'promotional' | 'cinematic' }) {
  const { t, tr } = useLang()
  const price = pkg[style]
  const cine = style === 'cinematic'
  const name = t(cine ? 'ads.cinematic' : 'ads.promotional')
  return (
    <article className={`relative flex flex-col overflow-hidden rounded-[28px] p-6 sm:p-7 ${cine ? 'bg-[#0b0b10] text-white' : 'bg-surface-2'}`} data-testid={`price-${style}`}>
      {cine && <div aria-hidden className="absolute -right-28 -top-28 h-80 w-80 rounded-full opacity-60" style={{ background: 'radial-gradient(closest-side, #ff4f6e, rgb(164 60 240 / 0.4) 60%, transparent)' }} />}
      <div className="relative flex items-center justify-between gap-3">
        <span className={`inline-flex items-center gap-2 text-[20px] font-bold ${cine ? '' : ''}`}>
          {cine ? <Film size={22} aria-hidden /> : <Sparkles size={22} aria-hidden />} {name}
        </span>
        <ShareButton item={{ path: `/ads/${pkg.id}`, title: `${pkg.duration} ${style === 'cinematic' ? 'Cinematic' : 'Promotional'} Video Ad`, price: `${inr(price)} + 1 FREE poster` }} variant="icon" className={`shrink-0 ${cine ? '!bg-white/15 !text-white' : '!bg-surface'}`} />
      </div>
      <p className={`relative mt-2 text-[16px] ${cine ? 'text-white/70' : 'text-ink-2'}`}>{t(cine ? 'ads.cinematicNote' : 'ads.promotionalNote')}</p>
      <div className="relative mt-6 flex h-[68px] items-end overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={price}
            initial={{ y: 40, opacity: 0, filter: 'blur(6px)' }}
            animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
            exit={{ y: -40, opacity: 0, filter: 'blur(6px)' }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="text-[60px] font-bold leading-none tabular-nums tracking-[-0.045em]"
          >
            {inr(price)}
          </motion.span>
        </AnimatePresence>
      </div>
      <p className={`relative mt-2 text-[15px] font-semibold ${cine ? 'text-white/70' : 'text-ink-3'}`}>
        {tr(pkg, 'duration')} · <Gift size={14} className="mb-0.5 inline" /> {t('badge.freePoster')}
      </p>
      <div className="relative mt-6 flex gap-2">
        <WaButton className="w-full" label={t('cta.bookThis')} text={`Hi Dream Team Services, I want a ${pkg.duration} ${style} video ad (${inr(price)}).`} />
      </div>
    </article>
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
