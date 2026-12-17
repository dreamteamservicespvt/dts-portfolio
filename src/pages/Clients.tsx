import { ArrowLeft, ArrowUpRight, ChevronRight, MapPin } from 'lucide-react'
import { motion } from 'motion/react'
import { useMemo } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ClientCard, ClientTile, SERVICE_IDS, ServiceChips, SocialClientCard, TestimonialCard, clientHasShots } from '../components/Clients'
import { ClientLogo } from '../components/Media'
import { PageHero } from '../components/PageHero'
import { ShareButton } from '../components/Share'
import { Reveal, SectionHead, WaButton } from '../components/ui'
import { WebsiteCard } from '../components/WebsiteCard'
import { useContent } from '../data/content'
import type { Client, ServiceId } from '../data/types'
import { useLang } from '../i18n/lang'
import { dict, type StringKey } from '../i18n/strings'
import { lookFor } from '../lib/services'
import { hasAsset, shotPath } from '../lib/img'
import { useSeo } from '../seo/useSeo'
import NotFound from './NotFound'

export default function Clients() {
  const { slug } = useParams()
  return slug ? <ClientProfile slug={slug} /> : <ClientList />
}

/** Clients with a video review first, then by how much we did for them, then data order. */
export const rankClients = (list: Client[]) =>
  [...list].sort((a, b) => (b.testimonials.length ? 1 : 0) - (a.testimonials.length ? 1 : 0) || (clientHasShots(b) ? 1 : 0) - (clientHasShots(a) ? 1 : 0) || (a.socialRank ?? 999) - (b.socialRank ?? 999) || b.services.length - a.services.length || a.order - b.order)

const FILTER_KEY: Record<ServiceId | 'reviews', StringKey> = { websites: 'svc.websites', social: 'svc.social', ads: 'svc.ads', software: 'svc.software', design: 'svc.design', reviews: 'clients.reviews' }

function ClientList() {
  useSeo()
  const { t } = useLang()
  const c = useContent()
  const [params, setParams] = useSearchParams()
  const f = params.get('s') ?? ''
  const all = useMemo(() => rankClients(c.clients), [c.clients])
  const filters = [...SERVICE_IDS.filter((s) => c.clients.some((x) => x.services.includes(s))), ...(c.clients.some((x) => x.testimonials.length) ? (['reviews'] as const) : [])]
  const list = f === 'reviews' ? all.filter((x) => x.testimonials.length) : f ? all.filter((x) => x.services.includes(f as ServiceId)) : all
  // clients with a picture (review video, website or profile screenshot) get a big card; the rest a compact row
  const pictured = (x: Client) => x.testimonials.length > 0 || clientHasShots(x) || x.websites.some((w) => hasAsset(shotPath(w, 'desktop')))
  const rich = list.filter(pictured)
  const plain = list.filter((x) => !pictured(x))
  return (
    <>
      <PageHero service="clients" title={t('clients.title')} sub={t('clients.sub')} share={{ path: '/clients', title: `${c.clients.length} businesses we work for – Dream Team Services` }} />
      <section className="container-x">
        <div className="no-scrollbar -mx-5 mb-8 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0" role="toolbar" aria-label={t('clients.weDid')}>
          {[{ id: '', key: 'clients.all' as StringKey, n: c.clients.length }, ...filters.map((id) => ({ id, key: FILTER_KEY[id], n: id === 'reviews' ? c.clients.filter((x) => x.testimonials.length).length : c.clients.filter((x) => x.services.includes(id as ServiceId)).length }))].map((x) => {
            const on = f === x.id
            return (
              <button
                key={x.id || 'all'}
                type="button"
                aria-pressed={on}
                onClick={() => setParams(x.id ? { s: x.id } : {}, { replace: true })}
                className={`chip shrink-0 ${on ? 'bg-ink text-canvas' : 'bg-surface text-ink-2 shadow-card hairline'}`}
                data-testid={`client-filter-${x.id || 'all'}`}
              >
                {t(x.key)} <span className={`tabular-nums ${on ? 'opacity-70' : 'text-ink-3'}`}>{x.n}</span>
              </button>
            )
          })}
        </div>
        {list.length ? (
          <div id="client-grid">
            {rich.length > 0 && (
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
                {rich.map((x, i) => (
                  <Reveal as="li" key={x.slug} delay={Math.min(i * 0.03, 0.24)}>
                    <ClientCard c={x} websites={c.websites} />
                  </Reveal>
                ))}
              </ul>
            )}
            {plain.length > 0 && (
              <ul className={`grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3 ${rich.length ? 'mt-8' : ''}`}>
                {plain.map((x) => (
                  <li key={x.slug}>
                    <ClientTile c={x} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <p className="py-16 text-center text-ink-3">{t('clients.empty')}</p>
        )}
      </section>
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
