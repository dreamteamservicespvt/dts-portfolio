import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { ArrowLeft, ArrowUpRight, Laptop as LaptopIcon, Smartphone } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AutoRail } from '../components/AutoRail'
import { ClientLogo, Laptop, Phone, ShotImage, desktopShot, mobileShot } from '../components/Media'
import { ShareButton } from '../components/Share'
import { SectionHead } from '../components/ui'
import { WhatsAppIcon } from '../lib/brandIcons'
import { hasAsset } from '../lib/img'
import { WebsiteCard } from '../components/WebsiteCard'
import { WantSection } from '../components/want/WantSection'
import { useContent } from '../data/content'
import type { Website } from '../data/types'
import { useLang } from '../i18n/lang'
import { inr } from '../lib/format'
import { absUrl, waTo } from '../lib/site'
import { useSeo } from '../seo/useSeo'
import NotFound from './NotFound'
import './website-project.css'

const OUT = [0.22, 1, 0.36, 1] as const

/** WhatsApp text to DTS (99599 35203): the site's link, its category and a ready message (founder 21 Dec). */
function wantText(site: Website, category: string) {
  return [
    'Hi Dream Team Services, I saw this website in your portfolio. I want a website like this for my business.',
    '',
    `Website: ${site.name}`,
    `Link: ${site.url}`,
    `Category: ${category}`,
    `Business: ${site.kind}`,
    '',
    absUrl(`/websites/p/${site.slug}`),
  ].join('\n')
}

export default function WebsiteProject() {
  useSeo()
  const { t, tr } = useLang()
  const c = useContent()
  const { slug } = useParams()
  const site = c.websites.find((w) => w.slug === slug)
  if (!site) return <NotFound />
  return <Project key={site.slug} site={site} t={t} tr={tr} c={c} />
}

type L = ReturnType<typeof useLang>

function Project({ site, t, tr, c }: { site: Website; t: L['t']; tr: L['tr']; c: ReturnType<typeof useContent> }) {
  const reduce = !!useReducedMotion()
  const sector = c.company.websiteSectors.find((s) => s.id === site.sector)
  const more = c.websites.filter((w) => w.sector === site.sector && w.slug !== site.slug)
  const from = c.services.find((s) => s.id === 'websites')?.fromPrice ?? 4999
  const host = site.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
  const wa = waTo(wantText(site, sector?.name ?? site.kind))
  const words = site.name.split(/\s+/)
  const rise = (i: number) => (reduce ? { duration: 0 } : { duration: 0.85, ease: OUT, delay: 0.12 + i * 0.07 })
  const fade = (d: number) => (reduce ? { duration: 0 } : { duration: 0.7, ease: OUT, delay: d })

  // devices: grow + settle as they scroll into view
  const stageRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: stageRef, offset: ['start end', 'center center'] })
  const lapScale = useTransform(scrollYProgress, [0, 1], reduce ? [1, 1] : [0.86, 1])
  const lapY = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [40, 0])
  const phoneY = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [120, 0])

  return (
    <div className="wp">
      {/* ---- hero */}
      <section className="wp-hero">
        <div aria-hidden className="wp-ambient">
          {hasAsset(desktopShot(site)) && <img src={desktopShot(site)} alt="" />}
        </div>
        <div className="container-x relative">
          <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={fade(0)}>
            <Link to={sector ? `/websites/${sector.id}` : '/websites'} className="wp-back press">
              <ArrowLeft size={18} className="wp-back-arrow" /> {sector ? tr(sector, 'name') : t('web.title')}
            </Link>
          </motion.div>

          <div className="mt-7 flex flex-col items-center text-center sm:mt-9">
            <motion.div
              initial={reduce ? false : { opacity: 0, scale: 0.6, rotate: -8 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 18 }}
              className="wp-logo"
            >
              <ClientLogo site={site} size={80} />
            </motion.div>
            <h1 className="wp-title" aria-label={site.name}>
              {words.map((w, i) => (
                <span key={i} className="wp-word" aria-hidden>
                  <motion.span initial={reduce ? false : { y: '110%' }} animate={{ y: 0 }} transition={rise(i)}>
                    {w}
                  </motion.span>
                </span>
              ))}
            </h1>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={fade(0.35)} className="mt-4 flex flex-wrap justify-center gap-2">
              <span className="wp-tag">{tr(site, 'kind')}</span>
              {sector && <span className="wp-tag wp-tag--dim">{tr(sector, 'name')}</span>}
            </motion.div>
            <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={fade(0.45)} className="lead mt-5 max-w-[40ch] text-pretty">
              {tr(site, 'desc')}
            </motion.p>

            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={fade(0.55)} className="wp-actions">
              <a href={wa} target="_blank" rel="noopener noreferrer" className="wp-want" data-testid="want-like-this">
                <span className="wp-want-icon"><WhatsAppIcon size={22} /></span>
                <span>{t('web.wantThis')}</span>
              </a>
              <div className="wp-row">
                <a href={site.url} target="_blank" rel="noopener noreferrer" className="wp-open">
                  {t('cta.open')} <ArrowUpRight size={19} className="wp-arrow" />
                </a>
                <ShareButton variant="icon" item={{ path: `/websites/p/${site.slug}`, title: `${site.name} – website by Dream Team Services`, price: `Website from ${inr(from)}` }} className="wp-share" />
              </div>
              <a href={site.url} target="_blank" rel="noopener noreferrer" className="wp-host">
                <span className="wp-live" aria-hidden /> {host}
              </a>
            </motion.div>
          </div>

          {/* ---- devices */}
          <div ref={stageRef} className="wp-stage">
            <motion.div style={{ scale: lapScale, y: lapY }} className="wp-lap">
              <Laptop className="mx-auto w-full">
                <ShotImage src={desktopShot(site)} alt={`${site.name} website – laptop view`} width={1440} height={900} sizes="(min-width: 1024px) 900px, 88vw" priority fallbackSite={site} />
              </Laptop>
            </motion.div>
            <motion.div style={{ y: phoneY }} className="wp-phone">
              <div className={reduce ? '' : 'wp-float'}>
                <Phone>
                  <ShotImage src={mobileShot(site)} alt={`${site.name} website – phone view`} width={390} height={844} sizes="(min-width: 1024px) 210px, 28vw" priority fallbackSite={site} compact />
                </Phone>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <Views site={site} t={t} reduce={reduce} />

      {/* ---- facts */}
      <section className="container-x pt-14 sm:pt-20">
        <dl className="wp-facts">
          {[
            { k: t('web.business'), v: tr(site, 'kind') },
            { k: t('web.category'), v: sector ? tr(sector, 'name') : t('web.title') },
            { k: t('web.live'), v: host, href: site.url },
          ].map((f, i) => (
            <motion.div
              key={f.k}
              className="wp-fact"
              initial={reduce ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.6, ease: OUT, delay: i * 0.08 }}
            >
              <dt>{f.k}</dt>
              <dd>
                {f.href ? (
                  <a href={f.href} target="_blank" rel="noopener noreferrer" className="wp-fact-link">
                    {f.v} <ArrowUpRight size={16} className="wp-arrow" />
                  </a>
                ) : (
                  f.v
                )}
              </dd>
            </motion.div>
          ))}
        </dl>
      </section>

      {/* ---- CTA (founder's reference reel: DOTDNA "Contact us Today") */}
      <section className="container-x pt-14 sm:pt-20">
        <WantSection
          title={t('web.likeThis')}
          sub={`${t('web.startsAt')} ${inr(from)}. ${t('web.ctaSub')}`}
          label={t('web.wantThis')}
          href={wa}
          testId="want-section"
        />
      </section>

      {more.length > 0 && (
        <section className="container-x pt-20">
          <SectionHead title={t('web.more')} sub={sector ? tr(sector, 'name') : undefined} />
          <AutoRail label={t('web.more')} itemClass="w-[84%] sm:w-[400px] lg:w-[380px]">
            {more.map((w) => (
              <WebsiteCard key={w.slug} site={w} />
            ))}
          </AutoRail>
        </section>
      )}
    </div>
  )
}

/** Laptop / Phone switch: an animated pill, the screenshot cross-fades inside a frame. */
function Views({ site, t, reduce }: { site: Website; t: L['t']; reduce: boolean }) {
  const [view, setView] = useState<'desk' | 'phone'>('desk')
  const tabs = [
    { id: 'desk' as const, label: t('label.desktop'), Icon: LaptopIcon },
    { id: 'phone' as const, label: t('label.mobile'), Icon: Smartphone },
  ]
  return (
    <section className="container-x pt-12 sm:pt-16">
      <div className="mx-auto max-w-[1040px]">
        <motion.h2
          className="wp-h2"
          initial={reduce ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, ease: OUT }}
        >
          {t('web.views')}
        </motion.h2>
        <div className="wp-tabs" role="tablist" aria-label={t('web.views')}>
          {tabs.map(({ id, label, Icon }) => (
            <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)} className={`wp-tab ${view === id ? 'is-on' : ''}`}>
              {view === id && <motion.span layoutId="wp-pill" className="wp-pill" transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }} />}
              <Icon size={17} className="relative" />
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>
        <div className={`wp-view ${view === 'phone' ? 'is-phone' : ''}`}>
          <AnimatePresence mode="wait" initial={false}>
            {view === 'desk' ? (
              <motion.div
                key="desk"
                className="wp-browser"
                initial={reduce ? false : { opacity: 0, y: 24, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -12, scale: 0.98, transition: { duration: 0.22 } }}
                transition={{ duration: 0.5, ease: OUT }}
              >
                <div className="wp-browser-bar" aria-hidden>
                  <i /><i /><i />
                  <span>{site.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
                </div>
                <div className="aspect-[16/10] overflow-hidden">
                  <ShotImage src={desktopShot(site)} alt={`${site.name} – full laptop screenshot`} width={1440} height={900} sizes="(min-width: 1024px) 1000px, 92vw" fallbackSite={site} />
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="phone"
                className="wp-phone-view"
                initial={reduce ? false : { opacity: 0, y: 30, rotate: -3 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -12, transition: { duration: 0.22 } }}
                transition={{ duration: 0.55, ease: OUT }}
              >
                <Phone>
                  <ShotImage src={mobileShot(site)} alt={`${site.name} – full phone screenshot`} width={390} height={844} sizes="300px" fallbackSite={site} compact />
                </Phone>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}
