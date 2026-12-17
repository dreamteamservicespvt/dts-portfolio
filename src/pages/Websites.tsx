import { AnimatePresence, motion } from 'motion/react'
import { MessageCircle, Palette, Search, Smartphone } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { PageHero } from '../components/PageHero'
import { ShareButton } from '../components/Share'
import { Reveal, WaButton, useSpotlight } from '../components/ui'
import { WebsiteCard } from '../components/WebsiteCard'
import { useContent } from '../data/content'
import { useLang } from '../i18n/lang'
import { inr } from '../lib/format'
import { useSeo } from '../seo/useSeo'
import NotFound from './NotFound'

export default function Websites() {
  useSeo()
  const { t, tr, lang } = useLang()
  const c = useContent()
  const { sector } = useParams()
  const loc = useLocation()
  const sectors = c.company.websiteSectors
  const active = sectors.find((s) => s.id === sector)
  const fromUi = (loc.state as { ui?: boolean } | null)?.ui
  const list = active ? c.websites.filter((w) => w.sector === active.id) : c.websites
  const from = c.services.find((s) => s.id === 'websites')?.fromPrice ?? 4999
  useSpotlight(sector && !fromUi ? 'sector-grid' : undefined, [sector])
  const chipRow = useRef<HTMLDivElement>(null)
  useEffect(() => {
    chipRow.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [sector])
  if (sector && !active) return <NotFound />

  const feats = [
    { icon: Palette, label: t('web.f1') },
    { icon: Smartphone, label: t('web.f2') },
    { icon: Search, label: t('web.f3') },
    { icon: MessageCircle, label: t('web.f4') },
  ]
  const sharePath = active ? `/websites/${active.id}` : '/websites'
  const shareTitle = active ? `${active.name} websites by Dream Team Services` : `${c.websites.length} websites by Dream Team Services`

  return (
    <>
      <PageHero service="websites" title={t('web.title')} sub={t('web.sub')} />

      <section className="container-x">
        <Reveal>
          <ul className="mx-auto grid max-w-[980px] grid-cols-2 gap-3 sm:grid-cols-4">
            {feats.map((f) => (
              <li key={f.label} className="flex items-center gap-3 rounded-[22px] bg-surface p-4 shadow-card hairline">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-[rgb(var(--accent)/0.1)] text-accent-ink">
                  <f.icon size={22} aria-hidden />
                </span>
                <span className="text-[15px] font-semibold leading-snug">{f.label}</span>
              </li>
            ))}
          </ul>
        </Reveal>
      </section>

      <section className="pt-10 sm:pt-14">
        <div className="sticky top-[64px] z-30 py-3 glass hairline-b">
          <div ref={chipRow} className="container-x no-scrollbar flex gap-2 overflow-x-auto" role="tablist" aria-label="Sectors">
            <Chip to="/websites" on={!active} label={t('web.all')} count={c.websites.length} />
            {sectors.map((s) => (
              <Chip key={s.id} to={`/websites/${s.id}`} on={active?.id === s.id} label={tr(s, 'name')} count={c.websites.filter((w) => w.sector === s.id).length} />
            ))}
          </div>
        </div>

        <div className="container-x pt-8">
          <div className="mb-6 flex items-center justify-between gap-4">
            <p className="text-[17px] font-semibold text-ink-2">
              <span className="text-[28px] font-bold tabular-nums text-ink">{list.length}</span> {t('web.count')}
              {active && <span className="text-ink-3"> · {tr(active, 'name')}</span>}
            </p>
            <ShareButton item={{ path: sharePath, title: shareTitle, price: `Website from ${inr(from)}` }} />
          </div>
          <motion.ul id="sector-grid" layout className="grid gap-5 rounded-[32px] sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout" initial={false}>
              {list.map((w, i) => (
                <motion.li key={w.slug} className="min-w-0" layout initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ type: 'spring', stiffness: 380, damping: 34 }}>
                  <WebsiteCard site={w} priority={i < 2} />
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        </div>
      </section>

      <section className="container-x pt-20">
        <Reveal>
          <div className="bg-grad relative overflow-hidden rounded-[36px] p-8 text-center text-white sm:p-14">
            <h2 className="h-section">{t('web.likeThis')}</h2>
            <p className="mt-3 text-[20px] font-semibold text-white/85">
              {t('web.startsAt')} <span className="text-[34px] font-bold tabular-nums">{inr(from)}</span> {lang === 'te' ? t('price.from') : ''}
            </p>
            <div className="mt-7 flex justify-center">
              <WaButton size="lg" text={`Hi Dream Team Services, I want a website for my business (from ${inr(from)}).`} className="!bg-white !text-[#0b7a43]" />
            </div>
          </div>
        </Reveal>
      </section>
    </>
  )
}

function Chip({ to, on, label, count }: { to: string; on: boolean; label: string; count: number }) {
  return (
    <Link to={to} replace state={{ ui: true }} aria-current={on ? 'page' : undefined} className={`chip press shrink-0 ${on ? 'bg-ink text-canvas' : 'bg-surface text-ink-2 hairline hover:text-ink'}`}>
      {label}
      <span className={`rounded-full px-2 py-0.5 text-[13px] tabular-nums ${on ? 'bg-canvas/20' : 'bg-surface-2'}`}>{count}</span>
    </Link>
  )
}
