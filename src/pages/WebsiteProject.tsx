import { motion } from 'motion/react'
import { ArrowLeft, ArrowUpRight, Laptop as LaptopIcon, Smartphone } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { AutoRail } from '../components/AutoRail'
import { ClientLogo, Laptop, Phone, ShotImage, desktopShot, mobileShot } from '../components/Media'
import { ShareButton } from '../components/Share'
import { Reveal, SectionHead, WaButton } from '../components/ui'
import { WebsiteCard } from '../components/WebsiteCard'
import { useContent } from '../data/content'
import { useLang } from '../i18n/lang'
import { inr } from '../lib/format'
import { useSeo } from '../seo/useSeo'
import NotFound from './NotFound'

export default function WebsiteProject() {
  useSeo()
  const { t, tr, lang } = useLang()
  const c = useContent()
  const { slug } = useParams()
  const site = c.websites.find((w) => w.slug === slug)
  if (!site) return <NotFound />
  const sector = c.company.websiteSectors.find((s) => s.id === site.sector)
  const more = c.websites.filter((w) => w.sector === site.sector && w.slug !== site.slug)
  const from = c.services.find((s) => s.id === 'websites')?.fromPrice ?? 4999
  const host = site.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')

  return (
    <>
      <section className="relative overflow-hidden pt-6 sm:pt-10">
        <div aria-hidden className="bg-grad-soft pointer-events-none absolute inset-x-0 top-0 -z-10 h-[640px]" style={{ maskImage: 'linear-gradient(to bottom, black, transparent)' }} />
        <div className="container-x">
          <Link to={sector ? `/websites/${sector.id}` : '/websites'} className="chip -ml-2 text-ink-2 hover:text-ink">
            <ArrowLeft size={18} /> {sector ? tr(sector, 'name') : t('web.title')}
          </Link>
          <div className="mt-6 flex flex-col items-center text-center">
            <ClientLogo site={site} size={76} className="shadow-card" />
            <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }} className="h-display mt-5 max-w-[18ch] text-balance" style={{ fontSize: 'clamp(34px, 6vw, 68px)' }}>
              {site.name}
            </motion.h1>
            <span className="badge mt-4 bg-surface py-1.5 text-[15px] text-ink-2 shadow-card hairline">{tr(site, 'kind')}</span>
            <p className="lead mt-5 max-w-[42ch] text-pretty">{tr(site, 'desc')}</p>
            <div className="mt-7 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <a href={site.url} target="_blank" rel="noopener noreferrer" className="btn-primary min-h-[58px] px-7 text-[18px]">
                {t('cta.open')} <ArrowUpRight size={20} />
              </a>
              <ShareButton item={{ path: `/websites/p/${site.slug}`, title: `${site.name} – website by Dream Team Services`, price: `Website from ${inr(from)}` }} className="min-h-[58px] px-7 text-[18px]" />
            </div>
            <p className="mt-3 text-[14px] font-medium text-ink-3">{host}</p>
          </div>

          <div className="relative mx-auto mt-12 max-w-[1040px] pb-[8%]">
            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.1, ease: [0.23, 1, 0.32, 1] }}>
              <Laptop className="mx-auto w-[88%]">
                <ShotImage src={desktopShot(site)} alt={`${site.name} website – laptop view`} width={1440} height={900} sizes="(min-width: 1024px) 900px, 88vw" priority fallbackSite={site} />
              </Laptop>
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.25, ease: [0.23, 1, 0.32, 1] }} className="absolute bottom-0 right-0 w-[26%] sm:w-[20%]">
              <Phone>
                <ShotImage src={mobileShot(site)} alt={`${site.name} website – phone view`} width={390} height={844} sizes="(min-width: 1024px) 210px, 26vw" priority fallbackSite={site} compact />
              </Phone>
            </motion.div>
          </div>
        </div>
      </section>

      <section className="container-x pt-14">
        <Reveal>
          <div className="mx-auto grid max-w-[1040px] gap-5 md:grid-cols-[1fr_320px]">
            <div className="card overflow-hidden">
              <p className="flex items-center gap-2 p-5 pb-3 text-[15px] font-semibold text-ink-3">
                <LaptopIcon size={18} /> {t('label.desktop')}
              </p>
              <div className="aspect-[16/10] overflow-hidden border-t border-[rgb(var(--line)/0.08)]">
                <ShotImage src={desktopShot(site)} alt={`${site.name} – full laptop screenshot`} width={1440} height={900} sizes="(min-width: 1024px) 700px, 92vw" fallbackSite={site} />
              </div>
            </div>
            <div className="card overflow-hidden">
              <p className="flex items-center gap-2 p-5 pb-3 text-[15px] font-semibold text-ink-3">
                <Smartphone size={18} /> {t('label.mobile')}
              </p>
              <div className="mx-auto aspect-[390/700] max-h-[560px] overflow-hidden border-t border-[rgb(var(--line)/0.08)]">
                <ShotImage src={mobileShot(site)} alt={`${site.name} – full phone screenshot`} width={390} height={844} sizes="320px" fallbackSite={site} />
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="container-x pt-16">
        <Reveal>
          <div className="bg-grad mx-auto max-w-[1040px] overflow-hidden rounded-[36px] p-8 text-center text-white sm:p-12">
            <h2 className="h-section">{t('web.likeThis')}</h2>
            <p className="mt-3 text-[20px] font-semibold text-white/85">
              {t('web.startsAt')} <span className="text-[34px] font-bold tabular-nums">{inr(from)}</span> {lang === 'te' ? t('price.from') : ''}
            </p>
            <div className="mt-7 flex justify-center">
              <WaButton size="lg" text={`Hi Dream Team Services, I saw ${site.name}. I want a website like this (from ${inr(from)}).`} className="!bg-white !text-[#0b7a43]" />
            </div>
          </div>
        </Reveal>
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
    </>
  )
}
