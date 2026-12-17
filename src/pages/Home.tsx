import { animate, motion, useInView, useReducedMotion } from 'motion/react'
import { ArrowRight, ChevronRight, MapPin, MessageCircleMore, PenLine, Phone as PhoneIcon, Rocket, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AutoRail } from '../components/AutoRail'
import { ClientLogo, ShotImage, desktopShot } from '../components/Media'
import { bySocialStrength, sortedSocial } from '../components/Clients'
import { rankClients } from './Clients'
import { Reviews } from './Social'
import { ShareButton } from '../components/Share'
import { Reveal, SectionHead, WaButton } from '../components/ui'
import type { StringKey } from '../i18n/strings'
import { BrandIcon, WhatsAppIcon } from '../lib/brandIcons'
import { WebsiteCard } from '../components/WebsiteCard'
import { ComboCard } from '../components/ComboCard'
import { VideosTeaser } from '../components/VideoArt'
import { useContent } from '../data/content'
import type { Website } from '../data/types'
import { useLang } from '../i18n/lang'
import { inr } from '../lib/format'
import { hasAsset } from '../lib/img'
import { lookFor } from '../lib/services'
import { PHONE_DISPLAY, PHONE_TEL, waTo } from '../lib/site'
import { useSeo } from '../seo/useSeo'

const RAIL_PREF = ['sreerasthu-silvers', 'indus-crop-care', 'standard-elevators', 'brightix', 'liveteck']

function useRail(sites: Website[]) {
  return useMemo(() => {
    const withShot = sites.filter((s) => hasAsset(desktopShot(s)))
    const lead = RAIL_PREF.map((sl) => withShot.find((s) => s.slug === sl)).filter((s): s is Website => !!s)
    // carousel: preferred first, then sites with screenshots, keep data order otherwise
    return [...new Set([...lead, ...withShot, ...sites])].slice(0, 12)
  }, [sites])
}

export default function Home() {
  useSeo()
  const c = useContent()
  const rail = useRail(c.websites)
  return (
    <>
      <Hero />
      <Reviews className="pt-14 sm:pt-20" />
      <Work rail={rail} total={c.websites.length} />
      <AdsStrip />
      <SocialTeaser />
      <SoftwareTeaser />
      <OffersBlock />
      <How />
      <Counts />
      <Contact />
    </>
  )
}

const HERO_SERVICES = ['ads', 'websites', 'social', 'software', 'design'] as const

/** One screen, phone and desktop: who we are, what we do (pictures + prices), one WhatsApp button. */
function Hero() {
  const { t, lang } = useLang()
  const c = useContent()
  const reduce = useReducedMotion()
  const price = (id: string) => c.services.find((s) => s.id === id)?.fromPrice ?? null
  const logos = useMemo(() => rankClients(c.clients).filter((x) => x.logo || x.logoUrl).slice(0, 5), [c.clients])
  const tiles = [
    ...HERO_SERVICES.map((id) => ({ id: id as string, to: lookFor(id).to, look: lookFor(id), name: t(`svc.${id}` as StringKey), price: price(id), month: id === 'social' })),
    { id: 'clients', to: '/clients', look: lookFor('clients'), name: t('hero.clients'), price: null as number | null, month: false },
  ]
  return (
    <section className="hero-screen relative flex flex-col justify-center overflow-hidden" data-testid="hero">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[-30%] -z-10 mx-auto h-[760px] max-w-[1200px]" style={{ background: 'radial-gradient(40% 50% at 25% 45%, rgb(106 79 240 / 0.13), transparent 70%), radial-gradient(40% 50% at 78% 40%, rgb(18 181 208 / 0.13), transparent 70%)' }} />
      <div className="hero-grid container-x grid items-center lg:grid-cols-[1fr_1.1fr] lg:gap-14">
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
          <p className="hero-kicker inline-flex items-center gap-2 rounded-full bg-surface px-3.5 py-1.5 text-[13px] font-semibold text-ink-2 shadow-card hairline sm:text-[14px]">
            <MapPin size={14} className="text-accent" /> {t('home.eyebrow')}
          </p>
          <motion.h1 initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.23, 1, 0.32, 1] }} className="hero-title max-w-[16ch] text-balance font-bold">
            {lang === 'te' ? t('hero.title') : (
              <>
                We grow your <span className="text-grad">business</span> online
              </>
            )}
          </motion.h1>
          <p className="hero-sub max-w-[34ch] text-pretty text-ink-2">{t('hero.sub')}</p>
          <div className="hidden w-full flex-col gap-3 lg:mt-8 lg:flex">
            <HeroWa />
            <Link to="/clients" className="press group mt-2 flex items-center gap-3 self-start rounded-full py-1.5 pl-1.5 pr-4 hover:bg-surface-2">
              <span className="flex -space-x-2.5">
                {logos.map((x) => (
                  <ClientLogo key={x.slug} site={x} size={40} className="ring-2 ring-canvas" />
                ))}
              </span>
              <span className="text-[15px] font-semibold text-ink-2 group-hover:text-ink">
                <span className="tabular-nums text-ink">{c.clients.length}</span> {t('hero.businesses')} · {t('hero.clients')}
              </span>
              <ChevronRight size={18} className="text-ink-3" />
            </Link>
          </div>
        </div>
        <ul className="hero-tiles grid w-full grid-cols-3 lg:grid-cols-2">
          {tiles.map((x, i) => {
            const Icon = x.look.icon
            return (
              <motion.li key={x.id} initial={reduce ? false : { opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 30, delay: 0.08 + i * 0.045 }}>
                <Link to={x.to} className="hero-tile card press group relative flex h-full flex-col items-center overflow-hidden text-center lg:flex-col lg:items-start lg:text-left" data-testid={`hero-${x.id}`}>
                  <span aria-hidden className="absolute inset-0" style={{ background: `radial-gradient(120% 100% at 100% 0%, ${x.look.tint.replace(/0\.0\d\)/, '0.14)')}, transparent 65%)` }} />
                  <span className="hero-icon relative grid shrink-0 place-items-center text-white shadow-[0_10px_22px_-10px_rgb(0_0_0/0.5),inset_0_1px_0_rgb(255_255_255/0.3)]" style={{ background: x.look.tone }}>
                    <Icon className="h-[52%] w-[52%]" strokeWidth={2} aria-hidden />
                  </span>
                  <span className="relative flex w-full min-w-0 flex-1 flex-col lg:w-full">
                    <span className="hero-tile-name font-bold leading-tight tracking-[-0.01em]">{x.name}</span>
                    <span className="hero-tile-price mt-0.5 flex flex-wrap items-baseline justify-center gap-x-1 font-bold tabular-nums tracking-[-0.02em] lg:justify-start">
                      {x.id === 'clients' ? (
                        <>
                          {c.clients.length} <span className="hero-unit">{t('hero.businesses')}</span>
                        </>
                      ) : x.price == null ? (
                        <span className="hero-ask text-accent-ink">{t('price.ask')}</span>
                      ) : (
                        <>
                          {lang !== 'te' && <span className="hero-unit">{t('price.from')}</span>}
                          {inr(x.price)}
                          {(x.month || lang === 'te') && <span className="hero-unit">{x.month ? t('price.perMonth') : t('price.from')}</span>}
                        </>
                      )}
                    </span>
                  </span>
                  <ChevronRight size={18} className="relative hidden shrink-0 text-ink-3 lg:absolute lg:block lg:right-4 lg:top-4" aria-hidden />
                </Link>
              </motion.li>
            )
          })}
        </ul>
        <div className="w-full lg:hidden">
          <HeroWa />
        </div>
      </div>
    </section>
  )
}

function HeroWa() {
  const { t } = useLang()
  return (
    <a href={waTo('Hi Dream Team Services, I want to grow my business. Please share details.')} target="_blank" rel="noopener noreferrer" className="btn-wa hero-wa w-full gap-3 px-6 lg:w-auto lg:self-start lg:px-9" data-testid="hero-wa">
      <WhatsAppIcon size={28} />
      <span className="flex flex-col items-start leading-tight">
        <span className="text-[18px] font-bold">{t('cta.whatsapp')}</span>
        <span className="text-[14px] font-semibold tabular-nums text-white/85">{PHONE_DISPLAY}</span>
      </span>
    </a>
  )
}

function Work({ rail, total }: { rail: Website[]; total: number }) {
  const { t } = useLang()
  return (
    <section className="container-x pt-24 sm:pt-32" aria-labelledby="work">
      <SectionHead
        title={<span id="work">{t('home.workTitle')}</span>}
        sub={t('home.workSub')}
        action={
          <Link to="/websites" className="btn-ghost">
            {t('cta.seeAll')} · {total} <ArrowRight size={18} />
          </Link>
        }
      />
      <AutoRail label={t('home.workTitle')} itemClass="w-[84%] sm:w-[400px] lg:w-[380px]">
        {rail.map((s) => (
          <WebsiteCard key={s.slug} site={s} />
        ))}
      </AutoRail>
    </section>
  )
}

function AdsStrip() {
  const { t, tr } = useLang()
  const c = useContent()
  return (
    <section className="container-x pt-24 sm:pt-32">
      <Reveal>
        <div className="relative overflow-hidden rounded-[36px] bg-[#0b0b10] p-6 text-white sm:p-12">
          <div aria-hidden className="absolute -right-40 -top-40 h-[30rem] w-[30rem] rounded-full opacity-60" style={{ background: 'radial-gradient(closest-side, rgb(255 64 110 / 0.85), rgb(255 122 69 / 0.35) 55%, transparent)' }} />
          <div aria-hidden className="absolute -bottom-48 -left-10 h-[28rem] w-[28rem] rounded-full opacity-40" style={{ background: 'radial-gradient(closest-side, #3a72f5, transparent)' }} />
          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-xl">
              <span className="badge bg-white/10 text-white">
                <Sparkles size={15} /> {t('badge.freePoster')}
              </span>
              <h2 className="h-section mt-4">{tr(c.services[0], 'name')}</h2>
              <p className="mt-3 text-[18px] text-white/75">{t('ads.sub')}</p>
            </div>
            <Link to="/ads" className="btn min-h-[56px] self-start bg-white text-[#0b0b10] lg:self-auto">
              {t('cta.viewDetails')} <ArrowRight size={19} />
            </Link>
          </div>
          <ul className="relative mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {c.adPackages.map((p) => (
              <li key={p.id}>
                <Link to={`/ads/${p.id}`} className="press flex h-full flex-col rounded-[22px] bg-white/[0.08] p-4 ring-1 ring-white/10 backdrop-blur transition-colors hover:bg-white/[0.12] sm:p-5">
                  <span className="text-[15px] font-semibold text-white/70">{tr(p, 'duration')}</span>
                  <span className="mt-2 text-[28px] font-bold tabular-nums tracking-[-0.03em] sm:text-[34px]">{inr(p.promotional)}</span>
                  {p.popular && <span className="mt-2 self-start rounded-full bg-white px-2.5 py-0.5 text-[12px] font-bold text-[#0b0b10]">{t('badge.popular')}</span>}
                </Link>
              </li>
            ))}
          </ul>
          <div className="relative mt-4">
            <VideosTeaser dark />
          </div>
        </div>
      </Reveal>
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
          <Link to="/offers" className="btn-ghost">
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
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
        {items.map((x, i) => (
          <Reveal as="li" key={i} delay={i * 0.05} className="card p-6 text-center sm:p-8">
            <p className="text-grad text-[56px] font-bold leading-none tracking-[-0.045em] sm:text-[76px]">
              <CountUp to={x.n} />
            </p>
            <p className="mt-3 text-[16px] font-semibold leading-snug text-ink-2">{x.label}</p>
          </Reveal>
        ))}
      </ul>
    </section>
  )
}

function Contact() {
  const { t, tr } = useLang()
  const c = useContent()
  return (
    <section id="contact" className="container-x pt-24 sm:pt-32">
      <SectionHead title={t('home.contactTitle')} sub={t('home.contactSub')} align="center" />
      <Reveal>
        <div className="card grid overflow-hidden lg:grid-cols-[1fr_1.2fr]">
          <div className="flex flex-col gap-3 p-6 sm:p-10">
            <WaButton size="lg" className="w-full" text="Hi Dream Team Services, I want to talk about my business." />
            <a href={`tel:${PHONE_TEL}`} className="btn-ghost min-h-[60px] w-full text-[18px]">
              <PhoneIcon size={22} /> {t('cta.call')} · {PHONE_DISPLAY}
            </a>
            <div className="mt-4 rounded-[22px] bg-surface-2 p-5">
              <p className="text-[14px] font-semibold text-ink-3">{t('home.visit')}</p>
              <p className="mt-1 text-[19px] font-bold">{tr(c.company, 'city')}</p>
            </div>
            <ShareButton item={{ path: '/', title: 'Dream Team Services – Video ads, websites, software & social media' }} className="mt-2 w-full" />
          </div>
          <div className="relative min-h-[320px] bg-surface-2">
            <iframe
              title="Dream Team Services – Kakinada on Google Maps"
              src="https://www.google.com/maps?q=Kakinada,+Andhra+Pradesh&z=13&output=embed"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="absolute inset-0 h-full w-full border-0"
            />
          </div>
        </div>
      </Reveal>
    </section>
  )
}

