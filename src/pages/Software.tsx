import { ArrowLeft, ArrowUpRight, Check, ChevronRight, Wrench } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Laptop, Phone, ShotImage } from '../components/Media'
import { PageHero } from '../components/PageHero'
import { ShareButton } from '../components/Share'
import { Reveal, SectionHead, WaButton } from '../components/ui'
import { useContent } from '../data/content'
import type { Software as SW } from '../data/types'
import { useLang } from '../i18n/lang'
import { hasAsset } from '../lib/img'
import { useSeo } from '../seo/useSeo'
import NotFound from './NotFound'

const deskShot = (s: SW) => {
  if (s.shotUrl) return s.shotUrl
  const p = `/shots/software-${s.slug}-desktop.webp`
  return hasAsset(p) ? p : `/shots/${s.shot}`
}
const mobShot = (s: SW) => `/shots/software-${s.slug}-mobile.webp`
const split = (name: string) => {
  const [brand, ...rest] = name.split(/ [–-] /)
  return { brand, title: rest.join(' – ') || brand }
}

export default function Software() {
  useSeo()
  const { slug } = useParams()
  const c = useContent()
  if (slug) {
    const s = c.software.find((x) => x.slug === slug)
    return s ? <Detail s={s} /> : <NotFound />
  }
  return <List />
}

function List() {
  const { t, tr } = useLang()
  const c = useContent()
  return (
    <>
      <PageHero service="software" title={t('soft.title')} sub={t('soft.sub')} share={{ path: '/software', title: 'School & Gym software – Dream Team Services', price: 'Ask price on WhatsApp' }} />
      <section className="container-x">
        <div className="grid gap-6 lg:grid-cols-2">
          {c.software.map((s, i) => {
            const n = split(tr(s, 'name'))
            return (
              <Reveal key={s.slug} delay={i * 0.06}>
                <article className="card group flex h-full flex-col overflow-hidden">
                  <Link to={`/software/${s.slug}`} className="bg-grad-soft block bg-surface-2 px-[7%] pb-[6%] pt-[8%]">
                    <Laptop className="transition-transform duration-500 group-hover:-translate-y-1">
                      <ShotImage src={deskShot(s)} alt={`${n.title} screen`} width={1100} height={688} sizes="(min-width: 1024px) 520px, 86vw" priority={i === 0} />
                    </Laptop>
                  </Link>
                  <div className="flex flex-1 flex-col p-6 sm:p-8">
                    <p className="text-[15px] font-semibold text-ink-3">{n.brand}</p>
                    <h2 className="mt-1 text-[26px] font-bold leading-tight tracking-[-0.02em]">{n.title}</h2>
                    <p className="mt-3 text-[17px] text-ink-2">{tr(s, 'desc')}</p>
                    <div className="mt-auto flex gap-2 pt-6">
                      <Link to={`/software/${s.slug}`} className="btn-primary flex-1">
                        {t('cta.viewDetails')} <ChevronRight size={19} />
                      </Link>
                      <ShareButton item={{ path: `/software/${s.slug}`, title: s.name, price: 'Ask price on WhatsApp' }} variant="icon" className="h-[52px] w-[52px]" />
                    </div>
                  </div>
                </article>
              </Reveal>
            )
          })}
        </div>
      </section>
      <Custom />
    </>
  )
}

function Custom() {
  const { t } = useLang()
  return (
    <section className="container-x pt-20">
      <Reveal>
        <div className="relative overflow-hidden rounded-[36px] bg-[#0b0b10] p-8 text-center text-white sm:p-14">
          <div aria-hidden className="absolute -left-36 -top-40 h-[26rem] w-[26rem] rounded-full opacity-50" style={{ background: 'radial-gradient(closest-side, #8b5cf6, transparent)' }} />
          <div aria-hidden className="absolute -bottom-40 -right-32 h-[26rem] w-[26rem] rounded-full opacity-50" style={{ background: 'radial-gradient(closest-side, #4f5bff, transparent)' }} />
          <span className="relative mx-auto grid h-16 w-16 place-items-center rounded-[20px] bg-white/10">
            <Wrench size={30} />
          </span>
          <h2 className="h-section relative mt-5">{t('soft.custom')}</h2>
          <p className="relative mx-auto mt-3 max-w-[44ch] text-[18px] text-white/75">{t('soft.customSub')}</p>
          <div className="relative mt-7 flex justify-center">
            <WaButton size="lg" label={t('cta.askPrice')} text="Hi Dream Team Services, I need custom software for my business." />
          </div>
        </div>
      </Reveal>
    </section>
  )
}

function Detail({ s }: { s: SW }) {
  const { t, tr, lang } = useLang()
  const n = split(tr(s, 'name'))
  const feats = (lang === 'te' && s.features_te?.length ? s.features_te : s.features) ?? []
  const mob = mobShot(s)
  return (
    <>
      <section className="relative overflow-hidden pt-6 sm:pt-10">
        <div className="container-x">
          <Link to="/software" className="chip -ml-2 text-ink-2 hover:text-ink">
            <ArrowLeft size={18} /> {t('soft.title')}
          </Link>
        </div>
        <PageHero service="software" title={n.title} sub={tr(s, 'desc')} share={{ path: `/software/${s.slug}`, title: s.name, price: 'Ask price on WhatsApp' }}>
          <WaButton label={t('cta.askPrice')} text={`Hi Dream Team Services, please tell me the price of ${s.name}.`} />
        </PageHero>
        <div className="container-x">
          <div className="relative mx-auto max-w-[1000px] pb-[6%]">
            <Laptop className="mx-auto w-[90%]">
              <ShotImage src={deskShot(s)} alt={`${n.title} – laptop`} width={1440} height={900} sizes="(min-width: 1024px) 900px, 90vw" priority />
            </Laptop>
            {hasAsset(mob) && (
              <div className="absolute bottom-0 right-0 w-[24%] sm:w-[18%]">
                <Phone>
                  <ShotImage src={mob} alt={`${n.title} – phone`} width={390} height={844} sizes="200px" compact />
                </Phone>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="container-x pt-16">
        <SectionHead title={t('soft.what')} align="center" />
        <ul className="mx-auto grid max-w-[900px] gap-3 sm:grid-cols-2">
          {feats.map((f, i) => (
            <Reveal as="li" key={f} delay={i * 0.04} className="flex items-center gap-4 rounded-[22px] bg-surface p-5 shadow-card hairline">
              <span className="bg-grad grid h-11 w-11 shrink-0 place-items-center rounded-full text-white">
                <Check size={22} strokeWidth={2.6} aria-hidden />
              </span>
              <span className="text-[18px] font-semibold">{f}</span>
            </Reveal>
          ))}
        </ul>
        <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <WaButton size="lg" label={t('cta.askPrice')} text={`Hi Dream Team Services, please tell me the price of ${s.name}.`} />
          <a href={s.url} target="_blank" rel="noopener noreferrer" className="btn-ghost min-h-[60px] px-7 text-[18px]">
            {t('soft.open')} <ArrowUpRight size={20} />
          </a>
        </div>
      </section>
      <Custom />
    </>
  )
}
