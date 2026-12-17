import { animate, motion, useInView, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { ArrowRight, ChevronRight, MessageCircleMore, PenLine, Phone as PhoneIcon, Rocket, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AutoRail } from '../components/AutoRail'
import { Laptop, Phone, ShotImage, desktopShot, mobileShot } from '../components/Media'
import { ShareButton } from '../components/Share'
import { Reveal, SectionHead, WaButton } from '../components/ui'
import { WebsiteCard } from '../components/WebsiteCard'
import { ComboCard } from '../components/ComboCard'
import { useContent } from '../data/content'
import type { Website } from '../data/types'
import { useLang } from '../i18n/lang'
import { inr } from '../lib/format'
import { hasAsset } from '../lib/img'
import { lookFor } from '../lib/services'
import { PHONE_DISPLAY, PHONE_TEL } from '../lib/site'
import { useSeo } from '../seo/useSeo'

const HERO_PREF = ['sreerasthu-silvers', 'indus-crop-care', 'standard-elevators', 'brightix', 'liveteck']

function useFeatured(sites: Website[]) {
  return useMemo(() => {
    const withShot = sites.filter((s) => hasAsset(desktopShot(s)) && !s.preferMobile)
    const hero = HERO_PREF.map((sl) => withShot.find((s) => s.slug === sl)).find(Boolean) ?? withShot[0] ?? sites[0]
    // carousel: sites with screenshots first, keep data order otherwise
    const rail = [...withShot, ...sites.filter((s) => !withShot.includes(s))].slice(0, 12)
    return { hero, rail }
  }, [sites])
}

export default function Home() {
  useSeo()
  const c = useContent()
  const { hero, rail } = useFeatured(c.websites)
  return (
    <>
      <Hero site={hero} />
      <Services />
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

function Hero({ site }: { site: Website }) {
  const { t, tr, lang } = useLang()
  const c = useContent()
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const lift = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -60])
  const tilt = useTransform(scrollYProgress, [0, 0.6], [reduce ? 0 : 14, 0])
  const scale = useTransform(scrollYProgress, [0, 0.6], [reduce ? 1 : 0.94, 1])
  const phoneY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -120])
  const trust = (lang === 'te' && c.company.trustLine_te ? c.company.trustLine_te : c.company.trustLine) as string[]

  return (
    <section ref={ref} className="relative overflow-hidden pb-10 pt-8 sm:pt-14">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[-20%] -z-10 mx-auto h-[720px] max-w-[1200px] opacity-80" style={{ background: 'radial-gradient(40% 50% at 30% 40%, rgb(106 79 240 / 0.16), transparent 70%), radial-gradient(40% 50% at 72% 38%, rgb(18 181 208 / 0.16), transparent 70%)' }} />
      <div className="container-x flex flex-col items-center text-center">
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-[14px] font-semibold text-ink-2 shadow-card hairline">
          <Sparkles size={16} className="text-accent" /> {t('home.eyebrow')}
        </motion.p>
        <motion.h1 initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.05, ease: [0.23, 1, 0.32, 1] }} className="h-display mt-6 max-w-[14ch] text-balance">
          {t('home.title1')} <span className="text-grad">{t('home.title2')}</span>
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.15 }} className="lead mt-5 max-w-[36ch] text-pretty">
          {t('home.sub')}
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.25 }} className="mt-8 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center">
          <WaButton size="lg" text="Hi Dream Team Services, I want to grow my business. Please share details." />
          <Link to="/websites" className="btn-ghost min-h-[60px] px-7 text-[18px]">
            {t('cta.seeWork')} <ArrowRight size={20} />
          </Link>
        </motion.div>
        <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45 }} className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[15px] font-medium text-ink-3">
          {trust.map((x) => (
            <li key={x} className="inline-flex items-center gap-2">
              <span className="bg-grad h-1.5 w-1.5 rounded-full" /> {x}
            </li>
          ))}
        </motion.ul>
      </div>

      <div className="container-x mt-12 sm:mt-16" style={{ perspective: 1600 }}>
        <motion.div style={{ y: lift, rotateX: tilt, scale }} className="relative mx-auto w-full max-w-[980px] origin-top">
          <Link to={`/websites/p/${site.slug}`} aria-label={`${site.name} – ${tr(site, 'kind')}`} className="block">
            <Laptop className="mx-auto w-[92%] sm:w-[86%]" mask>
              <ShotImage src={desktopShot(site)} alt={`${site.name} website made by Dream Team Services`} width={1440} height={900} sizes="(min-width: 1024px) 840px, 92vw" priority fallbackSite={site} />
            </Laptop>
          </Link>
          <motion.div style={{ y: phoneY }} className="absolute -bottom-[6%] right-[1%] w-[25%] sm:right-[3%] sm:w-[19%]">
            <Phone mask>
              <ShotImage src={mobileShot(site)} alt={`${site.name} on a phone`} width={390} height={844} sizes="(min-width: 1024px) 190px, 25vw" priority fallbackSite={site} compact />
            </Phone>
          </motion.div>
          <div className="absolute -bottom-[2%] left-[1%] hidden rounded-2xl bg-surface/90 px-4 py-3 text-left shadow-lift backdrop-blur hairline sm:block">
            <p className="text-[13px] font-semibold text-ink-3">{t('label.live')}</p>
            <p className="text-[16px] font-bold">{site.name}</p>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

function Services() {
  const { t, tr, lang } = useLang()
  const c = useContent()
  return (
    <section className="container-x pt-20 sm:pt-28" aria-labelledby="need">
      <SectionHead eyebrow="Dream Team Services" title={<span id="need">{t('home.needTitle')}</span>} sub={t('home.needSub')} />
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6 lg:gap-5">
        {c.services.map((s, i) => {
          const look = lookFor(s.id)
          const Icon = look.icon
          const big = i < 2
          return (
            <Reveal as="li" key={s.id} delay={i * 0.05} className={big ? 'lg:col-span-3' : 'lg:col-span-2'}>
              <Link to={look.to} className="card press group relative flex h-full min-h-[150px] items-center gap-5 overflow-hidden p-5 transition-shadow duration-300 hover:shadow-lift sm:min-h-[210px] sm:flex-col sm:items-start sm:p-7">
                <span aria-hidden className="absolute inset-0 -z-0" style={{ background: `radial-gradient(120% 90% at 100% 0%, ${look.tint}, transparent 60%)` }} />
                <span className="relative grid h-16 w-16 shrink-0 place-items-center rounded-[20px] text-white shadow-[0_10px_24px_-10px_rgb(0_0_0/0.45),inset_0_1px_0_rgb(255_255_255/0.3)] sm:h-[72px] sm:w-[72px]" style={{ background: look.tone }}>
                  <Icon size={32} strokeWidth={2} aria-hidden />
                </span>
                <span className="relative flex min-w-0 flex-1 flex-col sm:w-full">
                  <span className="text-[22px] font-bold leading-tight tracking-[-0.02em] sm:text-[26px]">{tr(s, 'name')}</span>
                  <span className="mt-1 text-[16px] leading-snug text-ink-2">{tr(s, 'short')}</span>
                  <span className="mt-3 flex items-center justify-between gap-3">
                    <span className="text-[15px] font-semibold text-ink-3">
                      {s.fromPrice != null ? (
                        lang === 'te' ? (
                          <>
                            <span className="text-[22px] font-bold tabular-nums tracking-[-0.02em] text-ink">{inr(s.fromPrice)}</span> {t('price.from')}
                          </>
                        ) : (
                          <>
                            {t('price.from')} <span className="text-[22px] font-bold tabular-nums tracking-[-0.02em] text-ink">{inr(s.fromPrice)}</span>
                          </>
                        )
                      ) : (
                        <span className="text-[17px] font-bold text-ink">{t('price.onRequest')}</span>
                      )}
                    </span>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-surface-2 transition-transform duration-300 group-hover:translate-x-1">
                      <ChevronRight size={20} />
                    </span>
                  </span>
                </span>
              </Link>
            </Reveal>
          )
        })}
      </ul>
    </section>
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
    </section>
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
    { n: c.smmClients.length, label: t('home.count.smm'), to: '/social' },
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

