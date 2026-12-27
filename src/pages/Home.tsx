import { animate, motion, useInView, useReducedMotion } from 'motion/react'
import { ArrowRight, ArrowUpRight, ChevronRight, MessageCircleMore, PenLine, Phone as PhoneIcon, Rocket } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ClientLogo, ShotImage, desktopShot } from '../components/Media'
import { bySocialStrength, sortedSocial } from '../components/Clients'
import { rankClients } from './Clients'
import { ReviewCards } from '../components/reviewcards/ReviewCards'
import { AdReceipt } from '../components/adreceipt/AdReceipt'
import { ShareButton } from '../components/Share'
import { Reveal, SectionHead } from '../components/ui'
import { BrandIcon, WhatsAppIcon } from '../lib/brandIcons'
import { ComboCard } from '../components/ComboCard'
import { GlassReel } from '../components/glassreel/GlassReel'
import { Loader, shouldShowLoader } from '../components/space/Loader'
import { ParticleStage, type StageFrame } from '../components/space/ParticleStage'
import { useContent } from '../data/content'
import type { Website } from '../data/types'
import { useLang } from '../i18n/lang'
import { inr } from '../lib/format'
import { hasAsset } from '../lib/img'
import { lookFor } from '../lib/services'
import { PHONE_DISPLAY, PHONE_TEL, waTo } from '../lib/site'
import { useSeo } from '../seo/useSeo'
import { preferredTheme } from '../lib/theme'
import { WorkSlider } from '../components/workslider/WorkSlider'
import { ApMap } from '../components/apmap/ApMap'

const RAIL_PREF = ['sreerasthu-silvers', 'indus-crop-care', 'standard-elevators', 'brightix', 'liveteck']
const SERVICE_ORDER = ['ads', 'websites', 'social', 'software', 'design']
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => t * t * (3 - 2 * t)

function useRail(sites: Website[]) {
  return useMemo(() => {
    const withShot = sites.filter((s) => hasAsset(desktopShot(s)))
    const lead = RAIL_PREF.map((sl) => withShot.find((s) => s.slug === sl)).filter((s): s is Website => !!s)
    return [...new Set([...lead, ...withShot, ...sites])].slice(0, 12)
  }, [sites])
}

/** Home only: the dark "space" look (purple light, particles, Plus Jakarta Sans). Other pages keep the normal theme. */
function useSpaceTheme() {
  useLayoutEffect(() => {
    const root = document.documentElement
    root.classList.add('space', 'dark')
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const prev = meta?.content
    if (meta) meta.content = '#050508'
    return () => {
      root.classList.remove('space')
      if (preferredTheme() !== 'dark') root.classList.remove('dark')
      if (meta && prev) meta.content = prev
    }
  }, [])
}

export default function Home() {
  useSeo()
  useSpaceTheme()
  const c = useContent()
  const rail = useRail(c.websites)
  const reduce = !!useReducedMotion()
  // loader shows -> wipe starts (site revealed, hero animates) -> loader removed
  const [showLoader, setShowLoader] = useState(() => shouldShowLoader(reduce))
  const [loading, setLoading] = useState(showLoader)
  const reveal = useCallback(() => setLoading(false), [])
  const done = useCallback(() => setShowLoader(false), [])

  const services = useMemo(() => SERVICE_ORDER.map((id) => c.services.find((s) => s.id === id)).filter((s): s is NonNullable<typeof s> => !!s), [c.services])
  const heroSlot = useRef<HTMLDivElement>(null)
  const svcSlot = useRef<HTMLDivElement>(null)
  const svcSection = useRef<HTMLElement>(null)
  const active = useRef(0)
  const intro = useRef(loading ? 0 : 1)
  const [activeIdx, setActiveIdx] = useState(0)

  useEffect(() => {
    if (loading) return
    const a = animate(intro.current, 1, { duration: 1.4, ease: [0.23, 1, 0.32, 1], onUpdate: (v) => (intro.current = v) })
    return () => a.stop()
  }, [loading])

  // which service is in focus while the services panel is pinned
  useEffect(() => {
    let raf = 0
    const read = () => {
      raf = 0
      const sec = svcSection.current
      if (!sec) return
      const r = sec.getBoundingClientRect()
      const vh = window.innerHeight
      const p = clamp(-r.top / Math.max(1, r.height - vh))
      const i = Math.min(services.length - 1, Math.floor(p * services.length * 0.999))
      if (i !== active.current) {
        active.current = i
        setActiveIdx(i)
      }
    }
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read)
    }
    read()
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', on)
      window.removeEventListener('resize', on)
    }
  }, [services.length])

  const frame = useCallback((): StageFrame => {
    const hs = heroSlot.current?.getBoundingClientRect()
    const ss = svcSlot.current?.getBoundingClientRect()
    const sec = svcSection.current?.getBoundingClientRect()
    if (!hs || !ss || !sec) return { x: 0, y: 0, r: 0, shape: 'sphere', opacity: 0 }
    const vh = window.innerHeight
    const b = smooth(clamp((vh - sec.top) / vh))
    const x = lerp(hs.left + hs.width / 2, ss.left + ss.width / 2, b)
    const y = lerp(hs.top + hs.height / 2, ss.top + ss.height / 2, b)
    const r = lerp(hs.width / 2, ss.width / 2, b)
    const shape = b < 0.55 ? 'sphere' : services[active.current]?.id ?? 'sphere'
    const leave = clamp(sec.bottom / (vh * 0.55))
    const it = intro.current
    return { x, y: y + (1 - it) * 40, r: r * (0.6 + 0.4 * it), shape, opacity: leave * it }
  }, [services])

  const goTo = (i: number) => {
    const sec = svcSection.current
    if (!sec) return
    const top = sec.getBoundingClientRect().top + window.scrollY
    const span = sec.offsetHeight - window.innerHeight
    window.scrollTo({ top: top + ((i + 0.5) / services.length) * span, behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <div className="space-home relative">
      {showLoader && <Loader onReveal={reveal} onDone={done} />}
      <ParticleStage frame={frame} reduce={reduce} />
      <Hero slot={heroSlot} ready={!loading} />
      <Services sectionRef={svcSection} slot={svcSlot} services={services} activeIdx={activeIdx} onPick={goTo} />
      <div className="relative z-10">
        <WorkSlider sites={rail} total={c.websites.length} />
        <ReviewCards className="pt-24 sm:pt-32" />
        <AdsStrip />
        <SocialTeaser />
        <SoftwareTeaser />
        <OffersBlock />
        <Trusted />
        <How />
        <Counts />
        <Contact />
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ hero */

function Hero({ slot, ready }: { slot: React.RefObject<HTMLDivElement>; ready: boolean }) {
  const { t, lang } = useLang()
  const c = useContent()
  const reduce = useReducedMotion()
  const show = ready || !!reduce
  const word = 'DREAM TEAM'
  const stats = [
    { n: c.websites.length, plus: true, label: t('home.count.websites') },
    { n: c.clients.length, plus: true, label: t('hero.businesses') },
    { n: c.services.length, plus: true, label: t('home.count.services') },
  ]
  const rise = (d: number) => (reduce ? {} : { initial: { opacity: 0, y: 24 }, animate: show ? { opacity: 1, y: 0 } : {}, transition: { duration: 0.9, delay: d, ease: [0.23, 1, 0.32, 1] as const } })
  return (
    <section className="space-hero relative z-10 overflow-hidden" data-testid="hero">
      <span aria-hidden className="space-beam" />
      <span aria-hidden className="space-beam space-beam--soft" />
      <p aria-hidden className="space-watermark">
        {word.split('').map((ch, i) => (
          <motion.span
            key={i}
            initial={reduce ? false : { opacity: 0, y: '40%' }}
            animate={show ? { opacity: 1, y: '0%' } : {}}
            transition={{ duration: 1.1, delay: 0.04 * i, ease: [0.23, 1, 0.32, 1] }}
          >
            {ch === ' ' ? ' ' : ch}
          </motion.span>
        ))}
      </p>

      <div className="container-x relative flex min-h-[inherit] flex-col">
        <div className="space-hero-stage relative flex flex-1 items-center justify-center">
          <div ref={slot} aria-hidden className="space-hero-slot" />
          <motion.h1 {...rise(0.15)} className="space-hero-title relative text-balance">
            {lang === 'te' ? (
              t('hero.title')
            ) : (
              <>
                <span className="block">
                  We grow <em>your</em>
                </span>
                <span className="block sm:pl-[1.4em]">
                  <em>business</em> online
                </span>
              </>
            )}
          </motion.h1>
        </div>

        <div className="space-hero-foot flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <motion.div {...rise(0.3)} className="flex flex-col gap-4">
            <p className="max-w-[40ch] text-pretty text-[15px] leading-relaxed text-white/60 sm:text-[16px]">{t('home.sub')}</p>
            <div className="flex flex-wrap items-center gap-3">
              <a href={waTo('Hi Dream Team Services, I want to grow my business. Please share details.')} target="_blank" rel="noopener noreferrer" className="space-pill hero-wa" data-testid="hero-wa">
                <WhatsAppIcon size={22} />
                <span className="flex flex-col items-start leading-tight">
                  <span className="text-[16px] font-semibold">{t('cta.whatsapp')}</span>
                  <span className="font-mono text-[12px] tabular-nums text-white/75">{PHONE_DISPLAY}</span>
                </span>
                <span className="space-pill-arrow">
                  <ArrowUpRight size={18} />
                </span>
              </a>
              <Link to="/websites" className="space-link">
                {t('cta.seeWork')} <ArrowRight size={16} />
              </Link>
            </div>
          </motion.div>
          <motion.ul {...rise(0.42)} className="grid grid-cols-3 gap-4 sm:gap-8">
            {stats.map((s) => (
              <li key={s.label} className="min-w-0">
                <p className="text-[38px] font-semibold leading-none tracking-[-0.03em] tabular-nums sm:text-[42px]">
                  {s.n}
                  {s.plus && <span className="text-[#a2a3e9]">+</span>}
                </p>
                <p className="mt-2 font-mono text-[10.5px] uppercase leading-snug tracking-[0.08em] text-white/50 sm:text-[11px]">{s.label}</p>
              </li>
            ))}
          </motion.ul>
        </div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------- services */

type Svc = ReturnType<typeof useContent>['services'][number]

function Services({ sectionRef, slot, services, activeIdx, onPick }: { sectionRef: React.RefObject<HTMLElement>; slot: React.RefObject<HTMLDivElement>; services: Svc[]; activeIdx: number; onPick: (i: number) => void }) {
  const { t, tr } = useLang()
  return (
    <section ref={sectionRef} className="space-services relative z-10" style={{ height: `calc(${services.length * 62}vh + 100svh)` }} aria-labelledby="services-title" data-testid="services">
      <div className="space-services-pin">
        <div className="container-x grid h-full grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] gap-3 sm:gap-4 lg:grid-cols-[0.9fr_1.1fr] lg:grid-rows-1 lg:gap-10">
          <div className="space-services-head lg:hidden">
            <h2 id="services-title" className="space-h2">
              {t('space.services')}
            </h2>
          </div>
          <div className="relative flex min-h-0 items-center justify-center">
            <div ref={slot} aria-hidden className="space-svc-slot" />
            <p aria-hidden className="space-svc-index font-mono">
              0{activeIdx + 1} <span className="text-white/30">/ 0{services.length}</span>
            </p>
          </div>
          <div className="flex min-w-0 flex-col justify-center pb-3 sm:pb-4 lg:pb-0">
            <div className="hidden items-start justify-between gap-8 lg:flex">
              <h2 className="space-h2 whitespace-nowrap" aria-hidden>
                {t('space.services')}
              </h2>
              <p className="max-w-[34ch] pt-2 text-[14px] leading-relaxed text-white/55">{t('space.servicesSub')}</p>
            </div>
            <div className="space-track-wrap mt-2 lg:mt-10">
              <ol className="space-track" style={{ ['--i' as string]: activeIdx }}>
                {services.map((s, i) => {
                  const on = i === activeIdx
                  const look = lookFor(s.id)
                  const price = s.fromPrice
                  return (
                    <li key={s.id} className={`space-card ${on ? 'is-on' : ''}`} data-testid={`hero-${s.id}`}>
                      {on ? (
                        <Link to={look.to} className="flex h-full flex-col p-5 sm:p-6">
                          <span className="flex items-start justify-between gap-3">
                            <span className="text-[20px] font-semibold leading-tight tracking-[-0.02em] sm:text-[22px]">{tr(s, 'name')}</span>
                            <ArrowUpRight size={20} className="shrink-0" />
                          </span>
                          <span className="mt-auto block text-[14px] leading-relaxed text-white/80">{tr(s, 'blurb')}</span>
                          <span className="mt-4 flex items-baseline gap-1.5 border-t border-white/15 pt-4">
                            {price == null ? (
                              <span className="text-[16px] font-semibold">{t('price.ask')}</span>
                            ) : (
                              <>
                                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-white/65">{t('price.from')}</span>
                                <span className="text-[24px] font-semibold tabular-nums tracking-[-0.02em]">{inr(price)}</span>
                                {s.id === 'social' && <span className="text-[13px] text-white/65">{t('price.perMonth')}</span>}
                              </>
                            )}
                          </span>
                        </Link>
                      ) : (
                        <button type="button" onClick={() => onPick(i)} className="flex h-full w-full flex-col p-5 text-left sm:p-6" aria-label={tr(s, 'name')}>
                          <span className="flex w-full items-start justify-between">
                            <span className="font-mono text-[22px] text-white/85">0{i + 1}</span>
                            <ArrowUpRight size={18} className="text-white/50" />
                          </span>
                          <span className="mt-auto text-[15px] font-medium text-white/70">{tr(s, 'name')}</span>
                        </button>
                      )}
                    </li>
                  )
                })}
              </ol>
            </div>
            <div className="relative mt-3 flex items-center gap-2 sm:mt-5" aria-hidden>
              <span className="flex items-center gap-2">
                {services.map((s, i) => (
                  <span key={s.id} className={`h-[3px] rounded-full transition-all duration-500 ${i === activeIdx ? 'w-8 bg-[#a2a3e9]' : 'w-3 bg-white/20'}`} />
                ))}
              </span>
              {/* phones: small "keep scrolling" hint while more services are left (founder 21 Dec) */}
              <span className={`space-scroll-hint lg:hidden ${activeIdx >= services.length - 1 ? 'is-done' : ''}`}>
                <span className="space-scroll-mouse"><i /></span>
                <span>{t('space.scroll')}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------- trusted */

function Trusted() {
  const { t } = useLang()
  const c = useContent()
  const logos = useMemo(() => rankClients(c.clients).filter((x) => x.logo || x.logoUrl), [c.clients])
  const reduce = useReducedMotion()
  if (logos.length < 4) return null
  const COUNT = 36
  const ring = Array.from({ length: COUNT }, (_, i) => logos[i % logos.length])
  return (
    <section className="pt-24 sm:pt-36" aria-labelledby="trusted">
      <Reveal className="container-x text-center">
        <h2 id="trusted" className="space-h2">
          {t('space.trusted')}
        </h2>
        <p className="mt-3 font-mono text-[12px] uppercase tracking-[0.1em] text-white/50">
          {c.clients.length}+ {t('hero.businesses')}
        </p>
      </Reveal>
      <div className="space-arc" aria-hidden>
        <div className={`space-arc-ring ${reduce ? '' : 'is-spinning'}`}>
          {ring.map((x, i) => (
            <span key={i} className="space-arc-item" style={{ transform: `rotate(${(i * 360) / COUNT}deg) translateY(calc(var(--arc-r) * -1))` }}>
              <ClientLogo site={x} size={54} className="ring-1 ring-white/15" />
            </span>
          ))}
        </div>
        <span className="space-arc-horizon" />
      </div>
      <div className="container-x mt-2 text-center">
        <Link to="/clients" className="space-link">
          {t('nav.clients')} <ArrowRight size={16} />
        </Link>
      </div>
    </section>
  )
}

function AdsStrip() {
  const { t, tr, lang } = useLang()
  const c = useContent()
  // founder 21 Dec: no card, full-screen section; the receipt printer shows the prices on phones AND desktop
  return (
    // the section is full width (clips x overflow) so the glass carousel can run edge to edge; text stays in container-x
    <section className="ar-sec pt-24 sm:pt-32">
      <div className="container-x flex min-h-[100svh] flex-col justify-center">
      <div className="grid items-center gap-10 lg:grid-cols-[1fr_minmax(360px,420px)] lg:gap-16">
        <Reveal className="max-w-xl">
          {/* founder 21 Dec: big condensed title on ONE line (ref "Condensed" type) */}
          <h2 className={`ads-title${lang === 'te' ? ' ads-title--te' : ''}`}>{tr(c.services[0], 'name')}</h2>
          <p className="mt-3 text-[18px] text-ink-2">{t('ads.sub')}</p>
          <Link to="/ads" className="btn ads-cta mt-6 min-h-[56px] bg-white text-[#0b0b10]">
            {t('cta.viewDetails')} <ArrowRight size={19} />
          </Link>
        </Reveal>
        <AdReceipt packages={c.adPackages} className="mx-auto w-full max-w-[400px] lg:mx-0 lg:justify-self-end" />
      </div>
      {/* founder 21 Dec: ref reel "Glassy Carousel Animation" (3D glass cards -> player) */}
      <div className="mt-16 sm:mt-24">
        <GlassReel />
      </div>
      </div>
    </section>
  )
}

function SocialTeaser() {
  const { t, tr } = useLang()
  const c = useContent()
  return (
    <section className="container-x pt-24 sm:pt-32">
      <SectionHead
        title={tr(c.services.find((s) => s.id === 'social') ?? c.services[3], 'name')}
        sub={t('social.sub')}
        action={
          <Link to="/social" className="btn-ghost">
            {t('cta.viewDetails')} <ArrowRight size={18} />
          </Link>
        }
      />
      <ul className="no-scrollbar -mx-5 flex snap-x gap-4 overflow-x-auto scroll-px-5 px-5 pb-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {c.socialPackages.map((p, i) => (
          <Reveal as="li" key={p.id} delay={i * 0.05} className="w-[72%] shrink-0 snap-start sm:w-auto">
            <Link to={`/social/${p.id}`} className={`press relative flex h-full flex-col rounded-[28px] p-6 transition-shadow hover:shadow-lift ${p.best ? 'bg-grad text-white shadow-glow' : 'card'}`}>
              {p.best && <span className="badge mb-3 self-start bg-white/20 text-white">{t('badge.best')}</span>}
              <span className={`text-[20px] font-bold ${p.best ? '' : ''}`}>{tr(p, 'name')}</span>
              <span className="mt-3 text-[34px] font-bold tabular-nums tracking-[-0.03em]">{inr(p.price)}</span>
              <span className={`text-[15px] font-semibold ${p.best ? 'text-white/80' : 'text-ink-3'}`}>{t('price.perMonth')}</span>
            </Link>
          </Reveal>
        ))}
      </ul>
      <SocialAccountsRow />
    </section>
  )
}

function SocialAccountsRow() {
  const { t } = useLang()
  const c = useContent()
  const smm = useMemo(() => c.clients.filter((x) => x.services.includes('social')).sort(bySocialStrength), [c.clients])
  const faces = smm.filter((x) => x.logo || x.logoUrl).slice(0, 6)
  const platforms = (['instagram', 'facebook', 'youtube'] as const).filter((p) => smm.some((x) => sortedSocial(x).some((s) => s.platform === p)))
  if (!smm.length) return null
  return (
    <Reveal className="mt-5">
      <Link to="/social" className="card press group flex flex-col gap-4 p-5 transition-shadow hover:shadow-lift sm:flex-row sm:items-center sm:p-6" data-testid="home-accounts">
        <span className="flex -space-x-3">
          {faces.map((x) => (
            <ClientLogo key={x.slug} site={x} size={48} className="ring-[3px] ring-surface" />
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[19px] font-bold tracking-[-0.02em]">{t('social.accountsTitle')}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-2 text-[15px] font-medium text-ink-3">
            <span>
              <span className="font-bold tabular-nums text-ink">{smm.length}</span> {t('clients.count')}
            </span>
            {platforms.map((p) => (
              <BrandIcon key={p} name={p} size={18} brandColor />
            ))}
          </span>
        </span>
        <span className="btn-ghost min-h-[48px] self-start sm:self-auto">
          {t('cta.seeAll')} <ArrowRight size={18} />
        </span>
      </Link>
    </Reveal>
  )
}

function SoftwareTeaser() {
  const { t, tr } = useLang()
  const c = useContent()
  return (
    <section className="container-x pt-24 sm:pt-32">
      <SectionHead title={t('soft.title')} sub={t('soft.sub')} />
      <div className="grid gap-5 md:grid-cols-2">
        {c.software.map((s, i) => {
          const shot = s.shotUrl || `/shots/software-${s.slug}-desktop.webp`
          const src = hasAsset(shot) ? shot : `/shots/${s.shot}`
          return (
            <Reveal key={s.slug} delay={i * 0.06}>
              <Link to={`/software/${s.slug}`} className="card press group flex h-full flex-col overflow-hidden transition-shadow hover:shadow-lift">
                <div className="bg-grad-soft bg-surface-2 px-[8%] pt-[8%]">
                  <div className="overflow-hidden rounded-t-[16px] shadow-lift ring-1 ring-black/5 transition-transform duration-500 group-hover:-translate-y-1">
                    <div className="aspect-[16/10]">
                      <ShotImage src={src} alt={`${s.name} screen`} width={900} height={562} sizes="(min-width: 768px) 520px, 90vw" />
                    </div>
                  </div>
                </div>
                <div className="flex flex-1 items-center justify-between gap-4 p-6">
                  <div>
                    <h3 className="text-[21px] font-bold leading-tight tracking-[-0.02em]">{tr(s, 'name').split(/ [–-] /)[1] ?? tr(s, 'name')}</h3>
                    <p className="mt-1 text-[15px] text-ink-3">{tr(s, 'name').split(/ [–-] /)[0]}</p>
                  </div>
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface-2">
                    <ChevronRight size={20} />
                  </span>
                </div>
              </Link>
            </Reveal>
          )
        })}
      </div>
    </section>
  )
}

function OffersBlock() {
  const { t } = useLang()
  const c = useContent()
  return (
    <section className="container-x pt-24 sm:pt-32">
      <SectionHead
        title={t('home.offersTitle')}
        sub={t('home.offersSub')}
        action={
          <Link to="/ads#offers" className="btn-ghost">
            {t('cta.seeAll')} <ArrowRight size={18} />
          </Link>
        }
      />
      <div className="grid gap-5 md:grid-cols-2">
        {c.combos.map((k, i) => (
          <Reveal key={k.id} delay={i * 0.06}>
            <ComboCard k={k} />
          </Reveal>
        ))}
      </div>
    </section>
  )
}

function How() {
  const { t } = useLang()
  const steps = [
    { icon: MessageCircleMore, title: t('home.how1'), sub: t('home.how1s') },
    { icon: PenLine, title: t('home.how2'), sub: t('home.how2s') },
    { icon: Rocket, title: t('home.how3'), sub: t('home.how3s') },
  ]
  return (
    <section className="container-x pt-24 sm:pt-32">
      <SectionHead title={t('home.howTitle')} align="center" />
      <ol className="grid gap-4 md:grid-cols-3 md:gap-5">
        {steps.map((s, i) => (
          <Reveal as="li" key={i} delay={i * 0.08} className="card relative overflow-hidden p-6 sm:p-8">
            <span aria-hidden className="text-grad absolute right-5 top-2 text-[88px] font-bold leading-none opacity-25">
              {i + 1}
            </span>
            <span className="bg-grad grid h-14 w-14 place-items-center rounded-[18px] text-white shadow-glow">
              <s.icon size={28} aria-hidden />
            </span>
            <h3 className="mt-5 text-[22px] font-bold tracking-[-0.02em]">{s.title}</h3>
            <p className="mt-2 text-[17px] text-ink-2">{s.sub}</p>
          </Reveal>
        ))}
      </ol>
    </section>
  )
}

function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '-10% 0px' })
  const reduce = useReducedMotion()
  const [v, setV] = useState(reduce ? to : 0)
  useEffect(() => {
    if (!inView || reduce) return
    const a = animate(0, to, { duration: 1.4, ease: [0.23, 1, 0.32, 1], onUpdate: (x) => setV(Math.round(x)) })
    return () => a.stop()
  }, [inView, to, reduce])
  return (
    <span ref={ref} className="tabular-nums">
      {v}
    </span>
  )
}

function Counts() {
  const { t } = useLang()
  const c = useContent()
  // Real counts only, computed from the data
  const items = [
    { n: c.websites.length, label: t('home.count.websites'), to: '/websites' },
    { n: c.clients.filter((x) => x.services.includes('social')).length, label: t('home.count.smm'), to: '/social' },
    { n: c.software.length, label: t('home.count.software'), to: '/software' },
    { n: c.services.length, label: t('home.count.services'), to: '/' },
  ]
  return (
    <section className="container-x pt-24 sm:pt-32">
      <SectionHead title={t('home.countsTitle')} align="center" />
      <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-4 lg:grid-cols-4 lg:gap-5">
        {items.map((x, i) => (
          <Reveal as="li" key={i} delay={i * 0.05} className="card counts-item p-6 text-center sm:p-8">
            <p className="text-grad text-[56px] font-bold leading-none tracking-[-0.045em] sm:text-[76px]">
              <CountUp to={x.n} />
              <span className="counts-plus" aria-hidden>
                +
              </span>
            </p>
            <p className="mt-3 text-[16px] font-semibold leading-snug text-ink-2">{x.label}</p>
          </Reveal>
        ))}
      </ul>
    </section>
  )
}

/* -------------------------------------------------------------- contact */

function LiveClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])
  let hm = '--:--'
  let s = '--'
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(now)
    const g = (k: string) => parts.find((p) => p.type === k)?.value ?? '--'
    hm = `${g('hour')}:${g('minute')}`
    s = g('second')
  } catch {
    /* old browser */
  }
  return (
    <p className="font-mono text-[44px] font-medium leading-none tracking-[-0.04em] tabular-nums sm:text-[72px]" suppressHydrationWarning>
      {hm}:{s}
    </p>
  )
}

function Contact() {
  const { t, tr } = useLang()
  const c = useContent()
  return (
    <section id="contact" className="container-x pt-24 sm:pt-36">
      <Reveal>
        <div className="space-aurora">
          <span aria-hidden className="space-aurora-a" />
          <span aria-hidden className="space-aurora-b" />
          <div className="relative flex flex-col gap-8 p-7 sm:p-12 lg:flex-row lg:items-end lg:justify-between lg:p-16">
            <div className="max-w-[30ch]">
              <p className="font-mono text-[12px] uppercase tracking-[0.12em] text-white/60">{t('home.contactTitle')}</p>
              <h2 className="mt-4 text-[30px] font-medium leading-[1.12] tracking-[-0.03em] sm:text-[46px]">{t('space.ctaTitle')}</h2>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
              <a href={waTo('Hi Dream Team Services, I want to talk about my business.')} target="_blank" rel="noopener noreferrer" className="space-pill">
                <WhatsAppIcon size={22} />
                <span className="text-[16px] font-semibold">{t('cta.whatsapp')}</span>
                <span className="space-pill-arrow">
                  <ArrowUpRight size={18} />
                </span>
              </a>
              <a href={`tel:${PHONE_TEL}`} className="space-pill space-pill--ghost">
                <PhoneIcon size={18} />
                <span className="text-[16px] font-semibold tabular-nums">{PHONE_DISPLAY}</span>
              </a>
            </div>
          </div>
        </div>
      </Reveal>
      <Reveal className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-panel hidden flex-col justify-between gap-8 p-7 sm:flex sm:p-10">
          <div>
            <p className="font-mono text-[12px] uppercase tracking-[0.12em] text-white/50">{t('space.localTime')}</p>
            <div className="mt-4">
              <LiveClock />
            </div>
          </div>
          <div className="grid gap-1">
            <p className="text-[14px] text-white/50">{t('home.visit')}</p>
            <p className="text-[19px] font-semibold">{tr(c.company, 'city')}</p>
            <p className="mt-1 text-[14px] text-white/50">{t('home.contactSub')}</p>
          </div>
          <ShareButton item={{ path: '/', title: 'Dream Team Services – Video ads, websites, software & social media' }} className="w-full sm:w-auto sm:self-start" />
        </div>
        <div className="relative">
          <ApMap />
        </div>
      </Reveal>
    </section>
  )
}
