import { Check, Clapperboard, Image as ImageIcon, LayoutGrid, Megaphone, Star, Timer } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { AccountDeck } from '../components/accountdeck/AccountDeck'
import { AccountsTitle } from '../components/accountdeck/AccountsTitle'
import { TestimonialCard, bySocialStrength, useTestimonials } from '../components/Clients'
import { ReviewDeck } from '../components/reviewdeck/ReviewDeck'
import { Logo } from '../components/Media'
import { SocialLogos } from '../components/socialstory/SocialLogos'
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
  const best = pkgs.find((p) => p.best) ?? pkgs[0]
  // founder 23 Dec: phones = the picker walks Starter -> Plus -> Pro -> Ultra Pro by itself while it is on screen;
  // one step every 2 s (founder 23 Dec: "2 seconds ki oka sari change avvali"). Only a tap on a package TAB stops it
  // (it opens /social/<id>). Founder 23 Dec night: on real phones it stopped after a step or two: a tap anywhere on the
  // big card (to stop a fling, or while reading) froze it for good; a mouse wheel on the laptop never taps, so localhost
  // looked fine. It walks while the tabs row is on screen. No URL change while it walks. Reduced motion = stays on the best value.
  const reduceMotion = useRef(typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches).current
  const [autoI, setAutoI] = useState(() => (reduceMotion ? Math.max(0, pkgs.indexOf(best)) : 0))
  const pickBox = useRef<HTMLDivElement>(null)
  const walk = !wide && !pkg && !reduceMotion && pkgs.length > 1
  useEffect(() => {
    const el = pickBox.current?.querySelector('[role=radiogroup]')
    if (!walk || !el) return
    let timer = 0
    const io = new IntersectionObserver(
      ([e]) => {
        window.clearInterval(timer)
        if (e?.isIntersecting) timer = window.setInterval(() => setAutoI((i) => (i + 1) % pkgs.length), 2000)
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      window.clearInterval(timer)
    }
  }, [walk, pkgs.length])
  const sel = (pkg ? pkgs.find((p) => p.id === pkg) : undefined) ?? (wide ? undefined : pkgs[autoI]) ?? best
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
            <ul className="mx-auto grid max-w-[760px] grid-cols-2 gap-4 xl:max-w-none xl:grid-cols-4 xl:gap-5">
              {pkgs.map((p, i) => (
                <Reveal as="li" key={p.id} delay={i * 0.05} className="h-full">
                  <PackageCard p={p} focus={p.id === pkg} n={i + 1} />
                </Reveal>
              ))}
            </ul>
          ) : (
            <div ref={pickBox} className="mx-auto max-w-[560px]">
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
              {/* all cards share one grid cell: the box keeps the tallest card's height, so the page never jumps while it walks */}
              <div className="sx-pk-stack mt-4">
                {pkgs.map((p, i) => {
                  const on = p.id === sel.id
                  return (
                    <div key={p.id} className={`sx-pk-slot ${on ? 'is-on' : ''}`} aria-hidden={on ? undefined : true} {...({ inert: on ? undefined : '' } as object)}>
                      <PackageCard p={p} focus={p.id === pkg} n={i + 1} />
                    </div>
                  )
                })}
              </div>
            </div>
          )}
          {!wide && <Compare pkgs={pkgs} sel={sel.id} />}
        </div>
      </section>

      <SocialReviews />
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

function PackageCard({ p, focus, n }: { p: SocialPackage; focus: boolean; n: number }) {
  const { t, tr, lang } = useLang()
  const items = lang === 'te' && p.items_te?.length ? p.items_te : p.items
  const best = !!p.best
  const price = inr(p.price)
  // light that follows the pointer over the card (desktop hover only, CSS ignores it on touch)
  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
  }
  return (
    <article
      id={`pkg-${p.id}`}
      className={`sx-plan ${best ? 'is-best' : ''} ${focus ? 'spotlight' : ''}`}
      data-testid={`social-${p.id}`}
      onPointerMove={onMove}
    >
      <span className="sx-plan-glow" aria-hidden />
      <div className="sx-plan-top">
        <span className="sx-plan-no" aria-hidden>
          {String(n).padStart(2, '0')}
        </span>
        <h3 className="sx-plan-name">{tr(p, 'name')}</h3>
        <ShareButton
          item={{
            path: `/social/${p.id}`,
            title: `${p.name} Social Media Package`,
            price: `${price} / month`,
          }}
          variant="icon"
          className="sx-plan-share shrink-0 !bg-white/10 !text-white"
        />
      </div>
      {best && (
        <span className="sx-plan-badge">
          <Star size={13} fill="currentColor" aria-hidden /> {t('badge.best')}
        </span>
      )}
      <p className="sx-plan-price">
        <span className="sx-plan-cur">{price.slice(0, 1)}</span>
        <span className="sx-plan-num">{price.slice(1)}</span>
        <span className="sx-plan-per">{t('price.perMonth')}</span>
      </p>
      {best && p.badge && <p className="sx-plan-tag">{tr(p, 'badge')}</p>}
      <hr className="sx-plan-rule" />
      <p className="sx-plan-k">{t('social.includes')}</p>
      <ul className="sx-plan-list">
        {items.map((it, i) => {
          const m = split(it)
          const Icon = ICONS[Math.min(i, ICONS.length - 1)]
          return (
            <li key={it}>
              <span className="sx-plan-ic">
                <Icon size={17} aria-hidden />
              </span>
              {m ? (
                <span className="sx-plan-li">
                  <b>{m[0]}</b> {m[1]}
                </span>
              ) : (
                <span className="sx-plan-li is-text">{it}</span>
              )}
            </li>
          )
        })}
      </ul>
      <div className="sx-plan-foot">
        <WaButton className="sx-plan-cta w-full" label={t('cta.bookThis')} text={`Hi Dream Team Services, I want the ${p.name} social media package (${price}/month).`} />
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

/** Phones: the Home page's "Client reviews" (torn-paper cards on the dark band), founder 23 Dec; desktop keeps the strip. */
/** founder 23 Dec: phones too = the reel's Dust frame (ReviewDeck), same as desktop */
function SocialReviews() {
  return <Reviews />
}

export function Reviews({ className = 'pt-20 sm:pt-28' }: { className?: string }) {
  const { t, lang } = useLang()
  const list = useTestimonials()
  if (!list.length) return null
  const strip = (
    <ul className={`no-scrollbar -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-2 sm:mx-0 sm:px-0 ${list.length === 1 ? 'justify-center sm:justify-start' : ''}`}>
        {list.map(({ t: item, client }) => (
          <li key={item.id} className="w-[74%] max-w-[300px] shrink-0 snap-start sm:w-[280px]">
            <TestimonialCard item={item} client={client} />
          </li>
        ))}
      </ul>
  )
  // founder 23 Dec: exactly the reel's 'Dust' frame: the review solid in the middle, dust clouds left and right
  return (
    <section className={className} aria-labelledby="reviews">
      {/* founder 23 Dec (late): desktop = title big + centred, tagline under it in retro caps that suit the script */}
      <div className={`container-x rd-head ${lang === 'te' ? '' : 'rd-head--en'}`}>
        {/* founder 23 Dec: English title in a bold retro script (white, black outline + 3D shadow) like his 'Creative' image */}
        <SectionHead title={<span id="reviews" className={lang === 'te' ? undefined : 'rd-script'}>{t('reviews.title')}</span>} sub={t('reviews.sub')} />
      </div>
      <ReviewDeck fallback={<div className="container-x">{strip}</div>} />
    </section>
  )
}

/** Deck order = strongest accounts; founder 23 Dec: Dr Ramesh Babu out, a business with a real logo (Gayatri Associates) in his place. */
const DECK_SWAP: Record<string, string> = { 'dr-ramesh-babu-mutiki-neurologist': 'gayatri-associates' }
const deckClients = (linked: Client[], smm: Client[]) =>
  linked.map((c) => (DECK_SWAP[c.slug] ? smm.find((x) => x.slug === DECK_SWAP[c.slug]) : c)).filter((c): c is Client => !!c)

function Accounts({ clients }: { clients: Client[] }) {
  const { t, lang } = useLang()
  const smm = clients.filter((c) => c.services.includes('social'))
  const linked = smm.filter((c) => c.social.length).sort(bySocialStrength)
  return (
    <>
      {linked.length > 0 && (
        <section id="accounts" className="pt-20 sm:pt-28" aria-labelledby="acc">
          <div className="container-x">
            {/* founder 23 Dec (late): English title = varsity lockup like his 'VARSITY Athletic Club' image; Telugu keeps the normal head */}
            {lang === 'te'
              ? <SectionHead align="center" title={<span id="acc">{t('social.accountsTitle')}</span>} sub={t('social.accountsSub')} />
              : <AccountsTitle id="acc" title={t('social.accountsTitle')} sub={t('social.accountsSub')} />}
          </div>
          {/* founder 23 Dec: cards copied from reference reel EM6CWlqPt (Fold / Dust WebGL deck), tap = account popup */}
          <AccountDeck clients={deckClients(linked, smm)} />
        </section>
      )}
      {/* founder 23 Dec: "More businesses we manage" list -> the "Our CLIENTS" logo rows, tap = client popup */}
      <SocialLogos clients={smm} />
    </>
  )
}
