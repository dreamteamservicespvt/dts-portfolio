import { ArrowLeft, ArrowUpRight, ChevronRight, MapPin } from 'lucide-react'
import { motion } from 'motion/react'
import { useCallback, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ServiceChips, SocialClientCard, TestimonialCard, clientHasShots, posterSrc, socialShot, sortedSocial } from '../components/Clients'
import { ClientArc } from '../components/clientwheel/ClientArc'
import { ClientSheet, type SheetOrigin } from '../components/clientwheel/ClientSheet'
import { ClientWheel, type WheelCopy, type WheelItem } from '../components/clientwheel/ClientWheel'
import { ClientLogo, desktopShot, mobileShot } from '../components/Media'
import { ShareButton } from '../components/Share'
import { SectionHead, WaButton } from '../components/ui'
import { WebsiteCard } from '../components/WebsiteCard'
import { useContent } from '../data/content'
import type { Client, Content, ServiceId } from '../data/types'
import { useLang } from '../i18n/lang'
import { dict, type StringKey } from '../i18n/strings'
import { lookFor } from '../lib/services'
import { hasAsset, img, logoPath, srcSet } from '../lib/img'
import { useSeo } from '../seo/useSeo'
import NotFound from './NotFound'

export default function Clients() {
  const { slug } = useParams()
  return slug ? <ClientProfile slug={slug} /> : <ClientList />
}

/** Clients with a video review first, then by how much we did for them, then data order. */
export const rankClients = (list: Client[]) =>
  [...list].sort((a, b) => (b.testimonials.length ? 1 : 0) - (a.testimonials.length ? 1 : 0) || (clientHasShots(b) ? 1 : 0) - (clientHasShots(a) ? 1 : 0) || (a.socialRank ?? 999) - (b.socialRank ?? 999) || b.services.length - a.services.length || a.order - b.order)

const WHEEL_COPY: Record<'en' | 'te', WheelCopy> = {
  en: { line1: 'Every business', line2: 'we work for', view: 'View', clients: 'Our clients' },
  te: { line1: 'మేము పనిచేసే', line2: 'ప్రతి బిజినెస్', view: 'చూడండి', clients: 'మా క్లయింట్స్' },
}

/** One portrait picture per client for the hero wheel: review video frame, website phone screenshot, else a profile screenshot. */
function wheelPicture(x: Client, websites: Content['websites']): Omit<WheelItem, 'slug' | 'name' | 'kind' | 'tag'> | null {
  const review = x.testimonials[0]
  if (review) {
    const p = posterSrc(review, 480)
    if (p) return { src: p, thumb: posterSrc(review, 48), pos: '50% 30%' }
  }
  for (const slug of x.websites) {
    const w = websites.find((v) => v.slug === slug)
    const m = w && mobileShot(w)
    if (m && hasAsset(m)) return { src: img(m, 480), srcSet: srcSet(m, [240, 360, 480, 640]), thumb: img(m, 48), pos: '50% 0%' }
  }
  const s = sortedSocial(x).find((v) => socialShot(x, v, 'desktop'))
  if (s) {
    const d = socialShot(x, s, 'desktop')
    return { src: img(d, 640), srcSet: srcSet(d, [360, 640, 900]), thumb: img(d, 48), pos: '42% 50%' }
  }
  for (const slug of x.websites) {
    const w = websites.find((v) => v.slug === slug)
    const d = w && desktopShot(w)
    if (d && hasAsset(d)) return { src: img(d, 640), srcSet: srcSet(d, [360, 640, 900]), thumb: img(d, 48), pos: '30% 0%' }
  }
  return null
}

const ARC_MAX = 15

const FILTER_KEY: Record<ServiceId | 'reviews', StringKey> = { websites: 'svc.websites', social: 'svc.social', ads: 'svc.ads', software: 'svc.software', design: 'svc.design', reviews: 'clients.reviews' }

function ClientList() {
  useSeo()
  const { t, tr, lang } = useLang()
  const c = useContent()
  const all = useMemo(() => rankClients(c.clients), [c.clients])
  // every client with a picture is a card in the hero wheel; the rest (no picture yet) stay as compact rows below
  const { wheel, plain } = useMemo(() => {
    const wheel: WheelItem[] = []
    const plain: Client[] = []
    for (const x of all) {
      const p = wheelPicture(x, c.websites)
      if (!p) {
        plain.push(x)
        continue
      }
      const main = x.services.find((s) => s !== 'design') ?? x.services[0]
      wheel.push({ slug: x.slug, name: x.name, kind: tr(x, 'kind'), tag: x.testimonials.length ? t('clients.withReview') : main ? t(FILTER_KEY[main]) : t('clients.title'), ...p })
    }
    // logo arc (founder 21 Dec): ONLY clients with a real logo file, never letter tiles; clients without a wheel card
    // first (the arc is their only place on the page), then the rest by rank, up to 15
    const hasLogo = (x: Client) => {
      const l = x.logoUrl || logoPath(x.logo)
      return !!l && hasAsset(l)
    }
    const seen = new Set<string>()
    const logos: Client[] = []
    for (const x of [...plain, ...all]) {
      if (logos.length >= ARC_MAX || seen.has(x.slug) || !hasLogo(x)) continue
      seen.add(x.slug)
      logos.push(x)
    }
    return { wheel, plain: logos }
  }, [all, c.websites, t, tr])
  const [sheet, setSheet] = useState<{ slug: string; origin: SheetOrigin } | null>(null)
  const openSheet = useCallback((slug: string, origin: SheetOrigin) => setSheet({ slug, origin }), [])
  const closeSheet = useCallback(() => setSheet(null), [])
  const picked = sheet ? (c.clients.find((x) => x.slug === sheet.slug) ?? null) : null
  return (
    <>
      <ClientWheel items={wheel} copy={WHEEL_COPY[lang === 'te' ? 'te' : 'en']} onOpen={openSheet} paused={!!sheet}>
        <ClientArc clients={plain} onOpen={openSheet} />
      </ClientWheel>
      <ClientSheet client={picked} origin={sheet?.origin ?? null} onClose={closeSheet} />
    </>
  )
}

function ClientProfile({ slug }: { slug: string }) {
  const { t, tr } = useLang()
  const c = useContent()
  const client = c.clients.find((x) => x.slug === slug || x.aliases?.includes(slug))
  useSeo()
  if (!client) return <NotFound />
  const sites = client.websites.map((s) => c.websites.find((w) => w.slug === s)).filter((w): w is NonNullable<typeof w> => !!w)
  const soft = client.software.map((s) => c.software.find((w) => w.slug === s)).filter((w): w is NonNullable<typeof w> => !!w)
  const services = client.services.map((s) => dict.en[`svc.${s}` as StringKey]).join(', ')
  return (
    <>
      <section className="relative overflow-hidden pb-6 pt-6 sm:pb-10 sm:pt-12">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-40 -z-10 mx-auto h-[460px] max-w-[1000px]" style={{ background: `radial-gradient(45% 55% at 50% 45%, ${lookFor('clients').tint.replace(/0\.0\d\)/, '0.2)')}, transparent 70%)` }} />
        <div className="container-x">
          <Link to="/clients" className="press -ml-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2 text-[15px] font-semibold text-ink-2 hover:text-ink">
            <ArrowLeft size={18} /> {t('clients.back')}
          </Link>
          <div className="mt-4 flex flex-col items-center text-center">
            <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 360, damping: 26 }}>
              <ClientLogo site={client} size={96} className="shadow-lift" />
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }} className="h-section mt-5 text-balance" data-testid="client-name">
              {tr(client, 'name')}
            </motion.h1>
            <p className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[17px] font-medium text-ink-2">
              {(client.kind || client.kind_te) && <span>{tr(client, 'kind')}</span>}
              {client.city && (
                <span className="inline-flex items-center gap-1">
                  <MapPin size={16} /> {tr(client, 'city')}
                </span>
              )}
            </p>
            <div className="mt-5">
              <ServiceChips services={client.services} />
            </div>
            <div className="mt-6 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <WaButton label={t('clients.wantSame')} text={`Hi Dream Team Services, I saw your work for ${client.name}. I want the same (${services}) for my business.`} />
              <ShareButton item={{ path: `/clients/${client.slug}`, title: `${client.name} – ${services} by Dream Team Services` }} />
            </div>
          </div>
        </div>
      </section>

      {client.testimonials.length > 0 && (
        <section className="container-x pt-10 sm:pt-16" aria-labelledby="c-review">
          <SectionHead title={<span id="c-review">{t('clients.review')}</span>} align="center" />
          <ul className="mx-auto grid max-w-[760px] justify-center gap-6 sm:grid-cols-2">
            {client.testimonials.map((x) => (
              <li key={x.id} className="mx-auto w-full max-w-[340px]">
                <TestimonialCard item={x} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {sites.length > 0 && (
        <section className="container-x pt-16 sm:pt-24" aria-labelledby="c-web">
          <SectionHead title={<span id="c-web">{t('clients.websites')}</span>} />
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2">
            {sites.map((w) => (
              <li key={w.slug}>
                <WebsiteCard site={w} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {client.social.length > 0 && (
        <section className="container-x pt-16 sm:pt-24" aria-labelledby="c-social">
          <SectionHead title={<span id="c-social">{t('clients.social')}</span>} />
          <div className="max-w-[640px]">
            <SocialClientCard c={client} showClientLink={false} />
          </div>
        </section>
      )}

      {soft.length > 0 && (
        <section className="container-x pt-16 sm:pt-24" aria-labelledby="c-soft">
          <SectionHead title={<span id="c-soft">{t('clients.software')}</span>} />
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
            {soft.map((s) => (
              <li key={s.slug}>
                <Link to={`/software/${s.slug}`} className="card press flex items-center justify-between gap-4 p-6">
                  <span className="text-[19px] font-bold">{tr(s, 'name')}</span>
                  <ChevronRight size={20} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {client.social.length === 0 && client.services.includes('social') && (
        <section className="container-x pt-16">
          <div className="card mx-auto flex max-w-[640px] items-center gap-4 p-6">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[18px] text-white" style={{ background: lookFor('social').tone }}>
              {(() => {
                const I = lookFor('social').icon
                return <I size={26} aria-hidden />
              })()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[18px] font-bold">{t('clients.social')}</p>
              <p className="text-[15px] text-ink-3">{t('social.sub')}</p>
            </div>
            <Link to="/social" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface-2" aria-label={t('nav.social')}>
              <ArrowUpRight size={19} />
            </Link>
          </div>
        </section>
      )}
    </>
  )
}
