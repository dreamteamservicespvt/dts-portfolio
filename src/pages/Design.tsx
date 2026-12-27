import { BadgeCheck, CreditCard, Image as ImageIcon, MapPinned, PenTool, Share2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ComboCard } from '../components/ComboCard'
import { PageHero } from '../components/PageHero'
import { Reveal, SectionHead, WaButton } from '../components/ui'
import { useContent } from '../data/content'
import { useLang } from '../i18n/lang'
import { inr } from '../lib/format'
import { useSeo } from '../seo/useSeo'

const ICON: Record<string, typeof PenTool> = { logo: PenTool, poster: ImageIcon, 'visiting-card': CreditCard, gbp: MapPinned, 'social-setup': Share2 }
const TONE: Record<string, string> = {
  logo: 'linear-gradient(140deg,#ffb020,#ff6a1a)',
  poster: 'linear-gradient(140deg,#ff7a45,#ff2d6f)',
  'visiting-card': 'linear-gradient(140deg,#3a72f5,#12b5d0)',
  gbp: 'linear-gradient(140deg,#22c55e,#0ea5a4)',
  'social-setup': 'linear-gradient(140deg,#f43f8e,#a43cf0)',
}

export default function Design() {
  useSeo()
  const { t, tr } = useLang()
  const c = useContent()
  const min = Math.min(...c.designItems.map((d) => d.price))
  return (
    <>
      <PageHero service="design" title={t('design.title')} sub={t('design.sub')} share={{ path: '/design', title: 'Design & Branding – Dream Team Services', price: `from ${inr(min)}` }} />
      <section className="container-x">
        <ul className="card mx-auto max-w-[860px] divide-y divide-[rgb(var(--line)/0.08)] overflow-hidden p-2 sm:p-3">
          {c.designItems.map((d, i) => {
            const Icon = ICON[d.id] ?? BadgeCheck
            const name = tr(d, 'name')
            const [main, extra] = name.split(/\s*\((.*)\)\s*$/)
            return (
              <Reveal as="li" key={d.id} delay={i * 0.04} y={10} className="flex items-center gap-4 rounded-[22px] p-4 sm:gap-5 sm:p-5">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[18px] text-white shadow-[0_10px_22px_-10px_rgb(0_0_0/0.45),inset_0_1px_0_rgb(255_255_255/0.3)]" style={{ background: TONE[d.id] ?? 'var(--grad)' }}>
                  <Icon size={26} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[19px] font-bold leading-tight tracking-[-0.01em]">{main}</p>
                  {extra && <p className="mt-1 text-[15px] leading-snug text-ink-3">{extra}</p>}
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[26px] font-bold leading-none tabular-nums tracking-[-0.03em] sm:text-[30px]">{inr(d.price)}</p>
                  {d.unit && <p className="mt-1 text-[14px] font-semibold text-ink-3">{tr(d, 'unit')}</p>}
                </div>
              </Reveal>
            )
          })}
        </ul>
        <div className="mt-8 flex justify-center">
          <WaButton size="lg" text="Hi Dream Team Services, I need design work (logo / posters / visiting card)." />
        </div>
      </section>
      <section className="container-x pt-20">
        <SectionHead title={t('design.combosTitle')} align="center" action={undefined} />
        <div className="mx-auto grid max-w-[1040px] gap-5 md:grid-cols-2">
          {c.combos.map((k) => (
            <ComboCard key={k.id} k={k} />
          ))}
        </div>
        <p className="mt-6 text-center">
          <Link to="/ads#offers" className="chip text-accent-ink">{t('offers.title')} →</Link>
        </p>
      </section>
    </>
  )
}
