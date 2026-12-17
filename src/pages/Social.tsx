import { Clapperboard, Image as ImageIcon, LayoutGrid, Megaphone, Star, Timer } from 'lucide-react'
import { useLocation, useParams } from 'react-router-dom'
import { PageHero } from '../components/PageHero'
import { ShareButton } from '../components/Share'
import { Reveal, SectionHead, WaButton, useSpotlight } from '../components/ui'
import { useContent } from '../data/content'
import type { SmmClient, SocialPackage } from '../data/types'
import { useLang } from '../i18n/lang'
import { BrandIcon } from '../lib/brandIcons'
import { inr } from '../lib/format'
import { img } from '../lib/img'
import { useSeo } from '../seo/useSeo'
import NotFound from './NotFound'

const ICONS = [Clapperboard, ImageIcon, LayoutGrid, Timer, Megaphone]

export default function Social() {
  useSeo()
  const { t } = useLang()
  const c = useContent()
  const { pkg } = useParams()
  const loc = useLocation()
  const fromUi = (loc.state as { ui?: boolean } | null)?.ui
  useSpotlight(pkg && !fromUi ? `pkg-${pkg}` : undefined, [pkg])
  if (pkg && !c.socialPackages.some((p) => p.id === pkg)) return <NotFound />
  return (
    <>
      <PageHero service="social" title={t('social.title')} sub={t('social.sub')} share={{ path: '/social', title: 'Social Media Management – Dream Team Services', price: `from ${inr(Math.min(...c.socialPackages.map((p) => p.price)))} / month` }} />
      <section className="container-x">
        <ul className="mx-auto grid max-w-[1040px] gap-5 md:grid-cols-2">
          {c.socialPackages.map((p, i) => (
            <Reveal as="li" key={p.id} delay={i * 0.05} className="h-full">
              <PackageCard p={p} focus={p.id === pkg} />
            </Reveal>
          ))}
        </ul>
      </section>
      <Clients list={c.smmClients} />
    </>
  )
}

function PackageCard({ p, focus }: { p: SocialPackage; focus: boolean }) {
  const { t, tr, lang } = useLang()
  const items = lang === 'te' && p.items_te?.length ? p.items_te : p.items
  const best = !!p.best
  return (
    <article id={`pkg-${p.id}`} className={`relative flex h-full flex-col overflow-hidden rounded-[30px] p-6 sm:p-7 ${best ? 'bg-[#0b0b10] text-white shadow-lift ring-2 ring-[rgb(var(--accent))]' : 'card'} ${focus ? 'spotlight' : ''}`} data-testid={`social-${p.id}`}>
      {best && <div aria-hidden className="absolute -right-32 -top-36 h-96 w-96 rounded-full opacity-60" style={{ background: 'radial-gradient(closest-side, #5b6cf5, rgb(18 181 208 / 0.35) 60%, transparent)' }} />}
      <div className="relative flex min-h-[32px] items-center justify-between gap-2">
        <h2 className="text-[24px] font-bold tracking-[-0.02em]">{tr(p, 'name')}</h2>
        <ShareButton item={{ path: `/social/${p.id}`, title: `${p.name} Social Media Package`, price: `${inr(p.price)} / month` }} variant="icon" className={`shrink-0 ${best ? '!bg-white/15 !text-white' : ''}`} />
      </div>
      {best && (
        <span className="badge bg-grad relative mt-2 self-start text-white">
          <Star size={14} fill="currentColor" /> {t('badge.best')}
        </span>
      )}
      {best && p.badge && <p className="relative mt-2 text-[15px] font-medium text-white/75">{tr(p, 'badge')}</p>}
      <p className="relative mt-5 flex flex-wrap items-baseline gap-x-1.5">
        <span className="text-[44px] font-bold leading-none tabular-nums tracking-[-0.04em]">{inr(p.price)}</span>
        <span className={`text-[16px] font-semibold ${best ? 'text-white/70' : 'text-ink-3'}`}>{t('price.perMonth')}</span>
      </p>
      <p className={`relative mt-6 text-[13px] font-semibold uppercase tracking-[0.08em] ${best ? 'text-white/60' : 'text-ink-3'}`}>{t('social.includes')}</p>
      <ul className="relative mt-3 grid gap-2.5">
        {items.map((it, i) => {
          const m = /^(\d+)\s+(.*)$/.exec(it)
          const Icon = ICONS[Math.min(i, ICONS.length - 1)]
          return (
            <li key={it} className="flex items-center gap-3">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-[12px] ${best ? 'bg-white/10' : 'bg-surface-2'}`}>
                <Icon size={19} aria-hidden />
              </span>
              {m ? (
                <span className="text-[17px] font-medium">
                  <span className="text-[21px] font-bold tabular-nums">{m[1]}</span> {m[2]}
                </span>
              ) : (
                <span className="text-[15px] font-medium leading-snug">{it}</span>
              )}
            </li>
          )
        })}
      </ul>
      <div className="relative mt-auto flex gap-2 pt-7">
        <WaButton className="w-full" label={t('cta.bookThis')} text={`Hi Dream Team Services, I want the ${p.name} social media package (${inr(p.price)}/month).`} />
      </div>
    </article>
  )
}

function Clients({ list }: { list: SmmClient[] }) {
  const { t } = useLang()
  const anyLinks = list.some((c) => c.instagram || c.facebook)
  return (
    <section className="container-x pt-20 sm:pt-28">
      <SectionHead title={t('social.clientsTitle')} sub={t('social.clientsSub')} align="center" />
      <p className="mb-8 text-center">
        <span className="text-grad text-[64px] font-bold leading-none tracking-[-0.04em] tabular-nums">{list.length}</span>
      </p>
      <ul className="mx-auto flex max-w-[1040px] flex-wrap justify-center gap-2.5">
        {list.map((c, i) => (
          <Reveal as="li" key={c.id} delay={Math.min(i * 0.015, 0.3)} y={8}>
            <ClientPill c={c} />
          </Reveal>
        ))}
      </ul>
      {!anyLinks && <p className="mt-6 text-center text-[15px] font-medium text-ink-3">{t('social.linksSoon')}</p>}
    </section>
  )
}

function ClientPill({ c }: { c: SmmClient }) {
  const initials = c.name.replace(/[^A-Za-z ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  const link = c.instagram || c.facebook
  const inner = (
    <>
      <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 text-[13px] font-bold text-ink-2">
        {c.logoUrl ? <img src={img(c.logoUrl, 96)} alt="" width={36} height={36} loading="lazy" className="h-full w-full object-cover" /> : initials}
      </span>
      <span className="text-[16px] font-semibold">{c.name}</span>
      {c.instagram && <BrandIcon name="instagram" size={18} brandColor />}
      {!c.instagram && c.facebook && <BrandIcon name="facebook" size={18} brandColor />}
    </>
  )
  const cls = 'flex min-h-[52px] items-center gap-3 rounded-full bg-surface py-1.5 pl-1.5 pr-5 shadow-card hairline'
  return link ? (
    <a href={link} target="_blank" rel="noopener noreferrer" className={`press ${cls} hover:shadow-lift`}>
      {inner}
    </a>
  ) : (
    <div className={cls}>{inner}</div>
  )
}
