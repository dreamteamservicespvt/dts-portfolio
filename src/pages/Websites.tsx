import { useEffect } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { WorkSlider } from '../components/workslider/WorkSlider'
import { SectorList } from '../components/workslider/SectorList'
import { desktopShot } from '../components/Media'
import { hasAsset } from '../lib/img'
import type { Website } from '../data/types'
import { WantSection } from '../components/want/WantSection'
import { absUrl, waTo } from '../lib/site'
import { useContent } from '../data/content'
import { useLang } from '../i18n/lang'
import { inr } from '../lib/format'
import { useSeo } from '../seo/useSeo'
import NotFound from './NotFound'

export default function Websites() {
  useSeo()
  const { t, tr } = useLang()
  const c = useContent()
  const { sector } = useParams()
  const loc = useLocation()
  const sectors = c.company.websiteSectors
  const active = sectors.find((s) => s.id === sector)
  const fromUi = (loc.state as { ui?: boolean } | null)?.ui
  const list = active ? c.websites.filter((w) => w.sector === active.id) : c.websites
  const from = c.services.find((s) => s.id === 'websites')?.fromPrice ?? 4999
  useEffect(() => {
    // a chip tap changes the slider above: bring it back into view
    if (fromUi) window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [sector, fromUi])
  if (sector && !active) return <NotFound />


  return (
    <>
      {/* the full-screen slider IS the website list (founder: no card grid under it); the chips filter it */}
      <WorkSlider key={active?.id ?? 'all'} sites={rankForSlider(list)} total={list.length} hero={{ title: active ? `${tr(active, 'name')} · ${t('web.title')}` : t('web.title'), sub: t('web.sub') }} limit={60} />

      <SectorList
        activeId={active?.id ?? 'all'}
        rows={[
          { id: 'all', to: '/websites', label: t('web.allSites'), sites: rankForSlider(c.websites) },
          // a type with fewer than 2 websites gives a slider with no cards (founder: Social Impact showed nothing) -> not listed
          ...sectors
            .map((s) => ({ id: s.id, to: `/websites/${s.id}`, label: tr(s, 'name'), sites: rankForSlider(c.websites.filter((w) => w.sector === s.id)) }))
            .filter((r) => r.sites.length >= 2),
        ]}
        head={
          <div className="mb-3 sm:mb-4">
            <h2 id="sector-title" className="sl-h2">{t('web.byType')}</h2>
            <p className="mt-3 max-w-[44ch] text-[15px] leading-relaxed text-ink-3">{t('web.byTypeSub')}</p>
          </div>
        }
      />

      <section className="container-x pt-16 sm:pt-20">
        <DemoTeaser />
      </section>

      <section className="container-x pt-16 sm:pt-20">
        <WantSection
          title={t('web.likeThis')}
          sub={`${t('web.startsAt')} ${inr(from)}. ${t('web.ctaSub')}`}
          label={t('web.wantThis')}
          href={waTo(`Hi Dream Team Services, I saw your websites portfolio. I want a website like this for my business (from ${inr(from)}).\n\n${absUrl(active ? `/websites/${active.id}` : '/websites')}`)}
          testId="want-section"
        />
      </section>
    </>
  )
}


/** Live online-store demo (/demo/fashion): the fashion landing page from the founder's reference reel, phone-first. */
function DemoTeaser() {
  const { lang } = useLang()
  const te = lang === 'te'
  return (
    <Link to="/demo/fashion" data-testid="demo-fashion-link" className="card group relative flex flex-col gap-5 overflow-hidden p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
      <div>
        <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-ink-3">{te ? 'లైవ్ డెమో' : 'Live demo'}</p>
        <h2 className="mt-2 text-[24px] font-bold leading-tight tracking-[-0.02em] sm:text-[30px]">{te ? 'ఆన్‌లైన్ స్టోర్ డెమో – Fashion.' : 'Online store demo – Fashion.'}</h2>
        <p className="mt-3 max-w-[52ch] text-[16px] text-ink-2">
          {te
            ? 'కార్డ్‌లు విచ్చుకునే హీరో, స్క్రోల్ చేస్తే ప్రోడక్ట్ రో, ఒక్క ట్యాప్‌తో ప్రోడక్ట్ పేజీ. ఫోన్‌లో ఓపెన్ చేసి చూడండి.'
            : 'Fan-out hero, scroll into a product row, one-tap product page with size and colour. Open it on your phone.'}
        </p>
      </div>
      <span className="btn-primary shrink-0 self-start sm:self-auto">
        {te ? 'డెమో ఓపెన్ చేయండి' : 'Open the demo'} <ArrowUpRight size={18} className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </span>
    </Link>
  )
}

const LEAD = ['sreerasthu-silvers', 'indus-crop-care', 'standard-elevators', 'brightix', 'liveteck']
/** strongest work first, only sites that have a desktop screenshot */
function rankForSlider(sites: Website[]) {
  const withShot = sites.filter((s) => hasAsset(desktopShot(s)))
  const lead = LEAD.map((sl) => withShot.find((s) => s.slug === sl)).filter((s): s is Website => !!s)
  return [...new Set([...lead, ...withShot])]
}
