import { useLocation, useParams } from 'react-router-dom'
import { ComboCard } from '../components/ComboCard'
import { PageHero } from '../components/PageHero'
import { Reveal, useSpotlight } from '../components/ui'
import { useContent } from '../data/content'
import { useLang } from '../i18n/lang'
import { inr } from '../lib/format'
import { useSeo } from '../seo/useSeo'
import NotFound from './NotFound'

export default function Offers() {
  useSeo()
  const { t } = useLang()
  const c = useContent()
  const { combo } = useParams()
  const loc = useLocation()
  const fromUi = (loc.state as { ui?: boolean } | null)?.ui
  useSpotlight(combo && !fromUi ? `combo-${combo}` : undefined, [combo])
  if (combo && !c.combos.some((k) => k.id === combo)) return <NotFound />
  const best = Math.max(...c.combos.map((k) => k.was - k.now))
  return (
    <>
      <PageHero service="offers" title={t('offers.title')} sub={t('offers.sub')} share={{ path: '/offers', title: 'Special combo offers – Dream Team Services', price: `save up to ${inr(best)}` }} />
      <section className="container-x">
        <div className="mx-auto grid max-w-[1040px] gap-5 md:grid-cols-2">
          {c.combos.map((k, i) => (
            <Reveal key={k.id} delay={i * 0.06}>
              <ComboCard k={k} highlight={false} />
            </Reveal>
          ))}
        </div>
      </section>
    </>
  )
}
