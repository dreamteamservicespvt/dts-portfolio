import { ArrowRight } from 'lucide-react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import te from '../data/te.json'
import { useLang } from '../i18n/lang'
import { VIDEO_CATS, catIcon, catTone } from '../lib/videos'

const CAT_TE: Record<string, string> = (te as { videoCategories?: Record<string, string> }).videoCategories ?? {}

/** Category artwork: shown while the Drive thumbnail loads, or instead of it when Drive refuses it. */
export function CatArt({ category, big = false }: { category: string; big?: boolean }) {
  const Icon = catIcon(category)
  return (
    <span className="absolute inset-0 grid place-items-center overflow-hidden" style={{ background: catTone(category) }} aria-hidden>
      <span className="absolute inset-0 opacity-25" style={{ background: 'radial-gradient(80% 50% at 50% 0%, rgb(255 255 255 / 0.55), transparent 70%)' }} />
      <span className="absolute inset-y-0 left-2 w-2 opacity-30" style={{ background: 'repeating-linear-gradient(to bottom, white 0 8px, transparent 8px 18px)' } as CSSProperties} />
      <span className="absolute inset-y-0 right-2 w-2 opacity-30" style={{ background: 'repeating-linear-gradient(to bottom, white 0 8px, transparent 8px 18px)' } as CSSProperties} />
      <Icon className={`text-white/90 drop-shadow ${big ? 'relative h-20 w-20' : 'absolute left-1/2 top-[16%] h-auto w-[34%] -translate-x-1/2'}`} strokeWidth={1.6} />
    </span>
  )
}


/** Link block to /ads/videos with real counts (no fetch: counts come from the bundled video-cats.json). */
export function VideosTeaser({ dark = false }: { dark?: boolean }) {
  const { t, lang } = useLang()
  const top = VIDEO_CATS.categories.slice(0, 6)
  return (
    <Link to="/ads/videos" className={`press group relative flex flex-col gap-6 overflow-hidden rounded-[30px] p-6 sm:flex-row sm:items-center sm:p-8 ${dark ? 'bg-white/[0.08] ring-1 ring-white/10 hover:bg-white/[0.12]' : 'card hover:shadow-lift'}`} data-testid="videos-teaser">
      <span className="relative flex h-[150px] shrink-0 items-end justify-center sm:h-[170px] sm:w-[250px]" aria-hidden>
        {top.slice(0, 5).map((c, i) => (
          <span
            key={c.slug}
            className="absolute bottom-0 aspect-[9/16] h-[120px] overflow-hidden rounded-[16px] shadow-lift ring-2 ring-white/70 transition-transform duration-500 sm:h-[140px]"
            style={{ transform: `translateX(${(i - 2) * 46}px) rotate(${(i - 2) * 7}deg) translateY(${Math.abs(i - 2) * 6}px)`, zIndex: 5 - Math.abs(i - 2), clipPath: 'inset(0 round 16px)' }}
          >
            <CatArt category={c.category} />
          </span>
        ))}
      </span>
      <span className="relative min-w-0 flex-1">
        <span className={`block text-[24px] font-bold leading-tight tracking-[-0.02em] sm:text-[28px] ${dark ? 'text-white' : ''}`}>{t('videos.teaserTitle')}</span>
        <span className={`mt-2 block text-[16px] ${dark ? 'text-white/75' : 'text-ink-2'}`}>{t('videos.teaserSub')}</span>
        <span className="mt-3 flex flex-wrap gap-1.5">
          {top.map((c) => (
            <span key={c.slug} className={`rounded-full px-2.5 py-1 text-[13px] font-semibold ${dark ? 'bg-white/10 text-white/85' : 'bg-surface-2 text-ink-2'}`}>
              {lang === 'te' ? CAT_TE[c.category] || c.category : c.category} · {c.count}
            </span>
          ))}
        </span>
        <span className={`btn mt-5 min-h-[52px] ${dark ? 'bg-white text-[#0b0b10]' : 'bg-ink text-canvas'}`}>
          <span className="tabular-nums">{VIDEO_CATS.total.toLocaleString('en-IN')}</span> {t('videos.count')} <ArrowRight size={19} />
        </span>
      </span>
    </Link>
  )
}
