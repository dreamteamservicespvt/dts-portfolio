import { useEffect } from 'react'
import { useLocation, useParams } from 'react-router-dom'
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


const LEAD = ['sreerasthu-silvers', 'indus-crop-care', 'standard-elevators', 'brightix', 'liveteck']
/** strongest work first, only sites that have a desktop screenshot */
function rankForSlider(sites: Website[]) {
  const withShot = sites.filter((s) => hasAsset(desktopShot(s)))
  const lead = LEAD.map((sl) => withShot.find((s) => s.slug === sl)).filter((s): s is Website => !!s)
  return [...new Set([...lead, ...withShot])]
}
