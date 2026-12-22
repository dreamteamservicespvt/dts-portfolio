import { Check, Clapperboard, Image as ImageIcon, LayoutGrid, Megaphone, Star, Timer } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ClientTile, SocialClientCard, TestimonialCard, bySocialStrength, useTestimonials } from '../components/Clients'
import { Logo } from '../components/Media'
import { SocialStory } from '../components/socialstory/SocialStory'
import { ShareButton } from '../components/Share'
import { Reveal, SectionHead, WaButton, useSpotlight } from '../components/ui'
import { useContent } from '../data/content'
import type { Client, SocialPackage } from '../data/types'
import { useLang } from '../i18n/lang'
import { inr } from '../lib/format'
import { useSeo } from '../seo/useSeo'
import NotFound from './NotFound'

const ICONS = [Clapperboard, ImageIcon, LayoutGrid, Timer, Megaphone]

export function useWide(q = '(min-width: 1024px)') {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const f = () => setOn(m.matches)
    f()
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [q])
  return on
}

/** "4 Videos" -> [4, "Videos"] */
const split = (s: string) => {
  const m = /^(\d+)\s+(.*)$/.exec(s)
  return m ? ([Number(m[1]), m[2]] as const) : null
}

export default function Social() {
  useSeo()
  const { t } = useLang()
  const c = useContent()
  const { pkg } = useParams()
  const loc = useLocation()
  const nav = useNavigate()
  const wide = useWide()
  const fromUi = (loc.state as { ui?: boolean } | null)?.ui
  useSpotlight(pkg && !fromUi ? `pkg-${pkg}` : undefined, [pkg])
  const pkgs = c.socialPackages
  const sel = pkgs.find((p) => p.id === pkg) ?? pkgs.find((p) => p.best) ?? pkgs[0]
  if (pkg && !pkgs.some((p) => p.id === pkg)) return <NotFound />
  return (
    <div className="sx-page">
      <SocialStory clients={c.clients.length} pages={c.clients.filter((x) => x.services.includes('social')).length} />

      <section className="container-x pt-24 sm:pt-28" aria-labelledby="sx-plans">
        <div className="sx-diff">
          <span className="sx-badge" aria-hidden>
            <Logo variant="mark" alt="" />
          </span>
          <p className="sx-diff-k">{t('sx.more')}</p>
          <h2 id="sx-plans" className="sx-diff-h">
            {t('sx.diff')}
          </h2>
          <div className="sx-diff-s flex flex-col items-center gap-4">
            <p>{t('social.pick')}</p>
            <ShareButton
              item={{
                path: '/social',
                title: 'Social Media Management – Dream Team Services',
                price: `from ${inr(Math.min(...pkgs.map((p) => p.price)))} / month`,
              }}
            />
          </div>
          {wide ? (
            <ul className="grid grid-cols-4 gap-4 xl:gap-5">
              {pkgs.map((p, i) => (
                <Reveal as="li" key={p.id} delay={i * 0.05} className="h-full">
                  <PackageCard p={p} focus={p.id === pkg} />
                </Reveal>
              ))}
            </ul>
          ) : (
            <div className="mx-auto max-w-[560px]">
              <div role="radiogroup" aria-label={t('social.pick')} className="grid grid-cols-4 gap-1 rounded-[22px] bg-surface-2 p-1 hairline">
                {pkgs.map((p) => {
                  const on = p.id === sel.id
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() =>
                        nav(`/social/${p.id}`, {
                          replace: true,
                          state: { ui: true },
                        })
                      }
                      className={`relative flex min-h-[64px] flex-col items-center justify-center rounded-[18px] px-1 text-center transition-colors ${on ? 'text-ink' : 'text-ink-3'}`}
                      data-testid={`pick-${p.id}`}
                    >
                      {on && (
                        <motion.span
                          layoutId="social-pick"
                          className="absolute inset-0 rounded-[18px] bg-surface shadow-card"
                          transition={{
                            type: 'spring',
                            stiffness: 500,
                            damping: 38,
                          }}
                        />
                      )}
                      <PickLabel p={p} />
                    </button>
                  )
                })}
              </div>
              <div className="mt-4">
                <PackageCard p={sel} focus={sel.id === pkg} />
              </div>
            </div>
          )}
          {!wide && <Compare pkgs={pkgs} sel={sel.id} />}
        </div>
      </section>

      <Reviews />
      <Accounts clients={c.clients} />
    </div>
  )
}

function PickLabel({ p }: { p: SocialPackage }) {
  const { tr } = useLang()
  return (
    <span className="relative flex flex-col items-center">
      <span className="text-[14px] font-bold leading-tight">{tr(p, 'name')}</span>
      <span className="mt-0.5 text-[12px] font-semibold tabular-nums opacity-80">{inr(p.price)}</span>
      {p.best && <Star size={11} fill="currentColor" className="absolute -right-3 -top-1 text-accent" aria-hidden />}
    </span>
  )
}

function PackageCard({ p, focus }: { p: SocialPackage; focus: boolean }) {
  const { t, tr, lang } = useLang()
  const items = lang === 'te' && p.items_te?.length ? p.items_te : p.items
  const best = !!p.best
  return (
    <article
      id={`pkg-${p.id}`}
      className={`relative flex h-full flex-col overflow-hidden rounded-[30px] p-6 ${best ? 'sx-best text-white' : 'card'} ${focus ? 'spotlight' : ''}`}
      data-testid={`social-${p.id}`}
    >
      {best && (
        <div
          aria-hidden
          className="absolute -right-32 -top-36 h-96 w-96 rounded-full opacity-50"
          style={{
            background: 'radial-gradient(closest-side, rgb(245 197 24 / 0.55), rgb(197 27 37 / 0.25) 60%, transparent)',
          }}
        />
      )}
      <div className="relative flex min-h-[32px] items-center justify-between gap-2">
        <h3 className="sx-price text-[30px] uppercase leading-none">{tr(p, 'name')}</h3>
        <ShareButton
          item={{
            path: `/social/${p.id}`,
            title: `${p.name} Social Media Package`,
            price: `${inr(p.price)} / month`,
          }}
          variant="icon"
          className={`shrink-0 ${best ? '!bg-white/15 !text-white' : ''}`}
        />
      </div>
      {best && (
        <span className="badge sx-best-badge relative mt-1 self-start">
          <Star size={14} fill="currentColor" /> {t('badge.best')}
        </span>
      )}
      <p className="relative mt-4 flex flex-wrap items-baseline gap-x-1.5">
        <span className="sx-price text-[52px] leading-none tabular-nums">{inr(p.price)}</span>
        <span className={`text-[16px] font-semibold ${best ? 'text-white/70' : 'text-ink-3'}`}>{t('price.perMonth')}</span>
      </p>
      {best && p.badge && <p className="relative mt-2 text-[14px] font-medium text-white/75">{tr(p, 'badge')}</p>}
      <p className={`relative mt-5 text-[13px] font-semibold uppercase tracking-[0.08em] ${best ? 'text-white/60' : 'text-ink-3'}`}>{t('social.includes')}</p>
      <ul className="relative mt-3 grid gap-2.5">
        {items.map((it, i) => {
          const m = split(it)
          const Icon = ICONS[Math.min(i, ICONS.length - 1)]
          return (
            <li key={it} className="flex items-center gap-3">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-[12px] ${best ? 'bg-white/10' : 'bg-surface-2'}`}>
                <Icon size={19} aria-hidden />
              </span>
              {m ? (
                <span className="text-[17px] font-medium">
                  <span className="text-[22px] font-bold tabular-nums">{m[0]}</span> {m[1]}
                </span>
              ) : (
                <span className="text-[15px] font-medium leading-snug">{it}</span>
              )}
            </li>
          )
        })}
      </ul>
      <div className="relative mt-auto pt-7">
        <WaButton className="w-full" label={t('cta.bookThis')} text={`Hi Dream Team Services, I want the ${p.name} social media package (${inr(p.price)}/month).`} />
      </div>
    </article>
  )
}

/** Phone: every package side by side, picture + number per row. */
function Compare({ pkgs, sel }: { pkgs: SocialPackage[]; sel: string }) {
  const { t, tr, lang } = useLang()
  const nav = useNavigate()
  const rows = useMemo(() => {
    const first = (lang === 'te' && pkgs[0]?.items_te?.length ? pkgs[0].items_te : pkgs[0]?.items) ?? []
    return first.map((it, i) => ({ i, label: split(it)?.[1] })).filter((r): r is { i: number; label: string } => !!r.label)
  }, [pkgs, lang])
  const cols = `minmax(0,1.15fr) repeat(${pkgs.length}, minmax(0,1fr))`
  const on = (id: string) => (id === sel ? 'bg-[rgb(var(--accent)/0.1)] text-accent-ink' : '')
  return (
    <section aria-labelledby="cmp">
      <Reveal className="card mx-auto mt-4 max-w-[560px] overflow-hidden p-2 sm:p-3">
        <h2 id="cmp" className="px-3 pb-2 pt-3 text-[20px] font-bold tracking-[-0.02em]">
          {t('social.compare')}
        </h2>
        <div role="table" aria-labelledby="cmp" className="text-center">
          <div role="row" className="grid items-end gap-1" style={{ gridTemplateColumns: cols }}>
            <span role="columnheader" className="text-left">
              <span className="sr-only">{t('social.includes')}</span>
            </span>
            {pkgs.map((p) => (
              <span role="columnheader" key={p.id} className={`rounded-t-[16px] ${on(p.id)}`}>
                <button
                  type="button"
                  onClick={() =>
                    nav(`/social/${p.id}`, {
                      replace: true,
                      state: { ui: true },
                    })
                  }
                  className="press flex min-h-[56px] w-full flex-col items-center justify-end px-0.5 pb-2 pt-2"
                >
                  <span className="text-[13px] font-bold leading-tight">{tr(p, 'name')}</span>
                  <span className="mt-0.5 text-[12px] font-semibold tabular-nums text-ink-2">{inr(p.price)}</span>
                </button>
              </span>
            ))}
          </div>
          {rows.map((r) => {
            const Icon = ICONS[Math.min(r.i, ICONS.length - 1)]
            return (
              <div role="row" key={r.i} className="grid items-stretch gap-1 border-t border-[rgb(var(--line)/var(--line-a))]" style={{ gridTemplateColumns: cols }}>
                <span role="rowheader" className="flex min-h-[60px] flex-col items-center justify-center gap-1 py-1.5 text-center text-[12px] font-semibold leading-tight text-ink-2">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-surface-2 text-ink">
                    <Icon size={16} aria-hidden />
                  </span>
                  {r.label}
                </span>
                {pkgs.map((p) => (
                  <span role="cell" key={p.id} className={`grid min-h-[60px] place-items-center text-[20px] font-bold tabular-nums ${on(p.id)}`}>
                    {split(p.items[r.i] ?? '')?.[0] ?? '–'}
                  </span>
                ))}
              </div>
            )
          })}
          <div role="row" className="grid items-stretch gap-1 border-t border-[rgb(var(--line)/var(--line-a))]" style={{ gridTemplateColumns: cols }}>
            <span role="rowheader" className="flex min-h-[60px] flex-col items-center justify-center gap-1 py-1.5 text-center text-[12px] font-semibold leading-tight text-ink-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-surface-2 text-ink">
                <Megaphone size={16} aria-hidden />
              </span>
              {t('social.metaAds')}
            </span>
            {pkgs.map((p) => (
              <span role="cell" key={p.id} className={`grid min-h-[60px] place-items-center rounded-b-[16px] ${on(p.id) || 'text-[#0b8045] dark:text-[#4ade80]'}`}>
                <Check size={20} strokeWidth={3} aria-label="✓" />
              </span>
            ))}
          </div>
        </div>
      </Reveal>
    </section>
  )
}

export function Reviews({ className = 'pt-20 sm:pt-28' }: { className?: string }) {
  const { t } = useLang()
  const list = useTestimonials()
  if (!list.length) return null
  return (
    <section className={`container-x ${className}`} aria-labelledby="reviews">
      <SectionHead title={<span id="reviews">{t('reviews.title')}</span>} sub={t('reviews.sub')} />
      <ul className={`no-scrollbar -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-2 sm:mx-0 sm:px-0 ${list.length === 1 ? 'justify-center sm:justify-start' : ''}`}>
        {list.map(({ t: item, client }) => (
          <li key={item.id} className="w-[74%] max-w-[300px] shrink-0 snap-start sm:w-[280px]">
            <TestimonialCard item={item} client={client} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function Accounts({ clients }: { clients: Client[] }) {
  const { t } = useLang()
  const smm = clients.filter((c) => c.services.includes('social'))
  const linked = smm.filter((c) => c.social.length).sort(bySocialStrength)
  const rest = smm.filter((c) => !c.social.length)
  return (
    <>
      {linked.length > 0 && (
        <section id="accounts" className="container-x pt-20 sm:pt-28" aria-labelledby="acc">
          <SectionHead title={<span id="acc">{t('social.accountsTitle')}</span>} sub={t('social.accountsSub')} />
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2 lg:grid-cols-3">
            {linked.map((c, i) => (
              <Reveal as="li" key={c.slug} delay={Math.min(i * 0.04, 0.2)}>
                <SocialClientCard c={c} />
              </Reveal>
            ))}
          </ul>
        </section>
      )}
      {rest.length > 0 && (
        <section className="container-x pt-16 sm:pt-20" aria-labelledby="more-smm">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <h2 id="more-smm" className="text-[26px] font-bold tracking-[-0.02em] sm:text-[32px]">
              {linked.length ? t('social.moreClients') : t('social.accountsTitle')}
            </h2>
            <p className="text-[15px] font-semibold text-ink-3">
              <span className="text-grad text-[28px] font-bold tabular-nums">{smm.length}</span> {t('clients.count')}
            </p>
          </div>
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((c) => (
              <li key={c.slug}>
                <ClientTile c={c} />
              </li>
            ))}
          </ul>
          <p className="mt-8 text-center">
            <Link to="/clients?s=social" className="btn-ghost">
              {t('clients.title')}
            </Link>
          </p>
        </section>
      )}
    </>
  )
}
