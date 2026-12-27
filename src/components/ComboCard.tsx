import type { Combo } from '../data/types'
import { useLang } from '../i18n/lang'
import { inr } from '../lib/format'
import { ShareButton } from './Share'
import { WaButton } from './ui'

export function ComboCard({ k, highlight = false }: { k: Combo; highlight?: boolean }) {
  const { t, tr } = useLang()
  const items = tr(k, 'items').split('+').map((x) => x.trim())
  return (
    <article id={`combo-${k.id}`} className={`card relative flex h-full flex-col overflow-hidden p-6 sm:p-8 ${highlight ? 'spotlight' : ''}`}>
      <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-[0.22]" style={{ background: 'radial-gradient(closest-side, #3a72f5, transparent)' }} />
      <div className="relative flex items-start justify-between gap-3">
        <h3 className="text-[24px] font-bold leading-tight tracking-[-0.02em]">{tr(k, 'name')}</h3>
        <ShareButton item={{ path: `/ads?offer=${k.id}`, title: k.name, price: `${inr(k.now)} (was ${inr(k.was)})` }} variant="icon" className="shrink-0" />
      </div>
      <ul className="relative mt-5 grid gap-2.5">
        {items.map((x) => (
          <li key={x} className="flex items-center gap-3 text-[17px] font-medium">
            <span className="bg-grad grid h-6 w-6 shrink-0 place-items-center rounded-full text-white">
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d="M2.5 6.2 5 8.6l4.6-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </span>
            {x}
          </li>
        ))}
      </ul>
      <div className="relative mt-auto pt-6">
        <span className="badge bg-[rgb(11_128_69/0.12)] text-[#0b7a43] dark:text-[#4ade80]">
          {t('price.youSave')} {inr(k.was - k.now)}
        </span>
      </div>
      <div className="relative mt-3 flex flex-wrap items-end gap-x-3 gap-y-1">
        <span className="text-[44px] font-bold leading-none tabular-nums tracking-[-0.04em]">{inr(k.now)}</span>
        <span className="pb-1 text-[19px] font-semibold tabular-nums text-ink-3 line-through decoration-2" aria-label={`${t('price.was')} ${inr(k.was)}`}>
          {inr(k.was)}
        </span>
      </div>
      <div className="relative mt-6 flex gap-2">
        <WaButton className="w-full" label={t('cta.bookThis')} text={`Hi Dream Team Services, I want the ${k.name} (${inr(k.now)}).`} />
      </div>
    </article>
  )
}

