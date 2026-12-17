import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Website } from '../data/types'
import { useLang } from '../i18n/lang'
import { ClientLogo, Laptop, Phone, ShotImage, desktopShot, mobileShot } from './Media'
import { ShareButton } from './Share'

export function WebsiteCard({ site, highlight = false, priority = false }: { site: Website; highlight?: boolean; priority?: boolean }) {
  const { t, tr } = useLang()
  const kind = tr(site, 'kind')
  return (
    <article id={`site-${site.slug}`} className={`card group relative flex h-full flex-col overflow-hidden transition-shadow duration-300 hover:shadow-lift ${highlight ? 'spotlight' : ''}`}>
      <Link to={`/websites/p/${site.slug}`} className="relative block bg-surface-2 px-[7%] pb-[7%] pt-[8%]" aria-label={site.name}>
        <div className="bg-grad-soft absolute inset-0" aria-hidden />
        {site.preferMobile ? (
          <div className="relative flex aspect-[16/11.2] items-center justify-center gap-[8%] transition-transform duration-500 ease-out group-hover:-translate-y-1">
            <ClientLogo site={site} size={88} className="shadow-lift" />
            <Phone className="w-[30%]">
              <ShotImage src={mobileShot(site)} alt={`${site.name} website on a phone`} width={390} height={844} sizes="160px" fallbackSite={site} compact priority={priority} />
            </Phone>
          </div>
        ) : (
        <div className="relative transition-transform duration-500 ease-out group-hover:-translate-y-1 group-hover:scale-[1.015]">
          <Laptop className="w-[88%]">
            <ShotImage src={desktopShot(site)} alt={`${site.name} website on a laptop`} width={720} height={450} sizes="(min-width: 1024px) 420px, 80vw" fallbackSite={site} priority={priority} compact />
          </Laptop>
          <Phone className="absolute -bottom-[4%] right-0 w-[24%]">
            <ShotImage src={mobileShot(site)} alt={`${site.name} website on a phone`} width={240} height={520} sizes="120px" fallbackSite={site} compact />
          </Phone>
        </div>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <ClientLogo site={site} size={44} />
          <div className="min-w-0">
            <h3 className="truncate text-[19px] font-bold leading-tight tracking-[-0.02em]">{site.name}</h3>
            <span className="mt-1 inline-block rounded-full bg-surface-2 px-2.5 py-0.5 text-[13px] font-semibold text-ink-2">{kind}</span>
          </div>
        </div>
        <p className="mt-3 line-clamp-2 text-[16px] leading-snug text-ink-2">{tr(site, 'desc')}</p>
        <div className="mt-auto flex items-center gap-2 pt-5">
          <a href={site.url} target="_blank" rel="noopener noreferrer" className="btn-primary min-h-[48px] flex-1 px-4 text-[16px]">
            {t('cta.open')} <ArrowUpRight size={18} />
          </a>
          <ShareButton item={{ path: `/websites/p/${site.slug}`, title: `${site.name} – website by Dream Team Services`, price: 'Website from ₹4,999' }} variant="icon" />
        </div>
      </div>
    </article>
  )
}
