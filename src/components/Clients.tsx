import { ArrowUpRight, ChevronRight, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Client, ClientSocial, ServiceId, SocialPlatform, Testimonial, Website } from '../data/types'
import { useContent } from '../data/content'
import { useLang } from '../i18n/lang'
import type { StringKey } from '../i18n/strings'
import { BrandIcon } from '../lib/brandIcons'
import { hasAsset, shotPath } from '../lib/img'
import { lookFor } from '../lib/services'
import { ClientLogo, Laptop, Phone, ShotImage, desktopShot } from './Media'

/* ---------- helpers ---------- */

export const PLATFORM_CODE: Record<SocialPlatform, 'ig' | 'fb' | 'yt'> = { instagram: 'ig', facebook: 'fb', youtube: 'yt' }
export const PLATFORM_NAME: Record<SocialPlatform, string> = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube' }
const PLATFORM_ORDER: SocialPlatform[] = ['instagram', 'facebook', 'youtube']

/** Profile screenshot: admin URL first, else the synced file /social/<slug>-<ig|fb|yt>-<view>.(webp|png|jpg). */
export function socialShot(c: Pick<Client, 'slug'>, s: ClientSocial, view: 'desktop' | 'mobile'): string {
  const set = view === 'desktop' ? s.shotDesktop : s.shotMobile
  if (set) return set
  const base = `/social/${c.slug}-${PLATFORM_CODE[s.platform]}-${view}`
  return ['webp', 'png', 'jpg', 'jpeg'].map((e) => `${base}.${e}`).find((p) => hasAsset(p)) ?? ''
}
export const hasSocialShot = (c: Client, s: ClientSocial) => !!(socialShot(c, s, 'desktop') || socialShot(c, s, 'mobile'))
export const sortedSocial = (c: Client) => [...c.social].sort((a, b) => PLATFORM_ORDER.indexOf(a.platform) - PLATFORM_ORDER.indexOf(b.platform))
export const clientHasShots = (c: Client) => c.social.some((s) => hasSocialShot(c, s))
/** Strongest social accounts first: screenshots, then socialRank (meta.json), then most platforms, then data order. */
export const bySocialStrength = (a: Client, b: Client) =>
  (clientHasShots(b) ? 1 : 0) - (clientHasShots(a) ? 1 : 0) || (a.socialRank ?? 999) - (b.socialRank ?? 999) || b.social.length - a.social.length || a.order - b.order

/** Cloudinary video: q_auto + 720 px wide for phones. Other URLs untouched. */
export function videoSrc(url: string) {
  if (!url.includes('res.cloudinary.com/') || !url.includes('/video/upload/')) return url
  return url.replace(/\/video\/upload\/(?!q_auto)/, '/video/upload/q_auto,w_720/')
}
/** Poster: given poster (resized when Cloudinary), else a frame at 2 s of the Cloudinary video. */
export function posterSrc(t: Pick<Testimonial, 'poster' | 'videoUrl'>, w = 540) {
  const p = t.poster || (t.videoUrl.includes('res.cloudinary.com/') ? t.videoUrl.replace(/\.(mp4|mov|webm)(\?.*)?$/i, '.jpg').replace('/video/upload/', '/video/upload/so_2/') : '')
  if (!p.includes('res.cloudinary.com/')) return p
  if (/\/upload\/[^/]*w_\d+/.test(p)) return p
  return p.replace(/\/(video|image)\/upload\/((?:so_[^/]+)\/)?/, (_m, kind, so) => `/${kind}/upload/${so ? so.slice(0, -1) + ',' : ''}w_${w},q_auto/`)
}

const SVC_KEY: Record<ServiceId, StringKey> = { ads: 'svc.ads', websites: 'svc.websites', social: 'svc.social', software: 'svc.software', design: 'svc.design' }
export const SERVICE_IDS: ServiceId[] = ['websites', 'social', 'ads', 'software', 'design']

export function ServiceChips({ services, size = 'md' }: { services: ServiceId[]; size?: 'sm' | 'md' }) {
  const { t } = useLang()
  const sm = size === 'sm'
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={t('clients.weDid')}>
      {SERVICE_IDS.filter((s) => services.includes(s)).map((s) => {
        const look = lookFor(s)
        const Icon = look.icon
        return (
          <li key={s} className={`inline-flex items-center gap-1.5 rounded-full bg-surface-2 font-semibold text-ink-2 ${sm ? 'py-1 pl-1 pr-2.5 text-[13px]' : 'py-1.5 pl-1.5 pr-3.5 text-[15px]'}`}>
            <span className={`grid shrink-0 place-items-center rounded-full text-white ${sm ? 'h-6 w-6' : 'h-7 w-7'}`} style={{ background: look.tone }}>
              <Icon size={sm ? 13 : 15} aria-hidden />
            </span>
            {t(SVC_KEY[s])}
          </li>
        )
      })}
    </ul>
  )
}

/* ---------- video testimonial ---------- */

export const PLAY_EVENT = 'dts:video-play'

/** 9:16 rounded player. Poster first, nothing downloads until tapped; tap plays WITH sound (never autoplay). */
export function TestimonialCard({ item, client, className = '' }: { item: Testimonial; client?: Pick<Client, 'slug' | 'name'>; className?: string }) {
  const { t, tr, lang } = useLang()
  const ref = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)
  useEffect(() => {
    const other = (e: Event) => {
      if ((e as CustomEvent).detail !== ref.current) ref.current?.pause()
    }
    window.addEventListener(PLAY_EVENT, other)
    return () => window.removeEventListener(PLAY_EVENT, other)
  }, [])
  const start = () => {
    const v = ref.current
    if (!v) return
    setStarted(true)
    v.muted = false
    // play() inside the tap handler keeps iOS Safari happy (sound allowed after a user gesture)
    void v.play().catch(() => { /* user can press the native play control */ })
  }
  const poster = posterSrc(item)
  return (
    <figure className={`flex flex-col ${className}`} data-testid="testimonial">
      <div className="clip-round relative aspect-[9/16] w-full overflow-hidden rounded-[28px] bg-[#0b0b10] shadow-lift" style={{ clipPath: 'inset(0 round 28px)' }}>
        <video
          ref={ref}
          src={videoSrc(item.videoUrl)}
          poster={poster || undefined}
          preload="none"
          playsInline
          controls={started}
          controlsList="nodownload"
          className="absolute inset-0 h-full w-full object-cover"
          onPlay={() => {
            setStarted(true)
            window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: ref.current }))
          }}
          aria-label={tr(item, 'title')}
        />
        {!started && (
          <button type="button" onClick={start} className="group absolute inset-0 flex flex-col justify-end text-left text-white" aria-label={`${t('reviews.play')}: ${item.person ?? tr(item, 'title')}`} data-testid="testimonial-play">
            {poster ? <img src={poster} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" /> : <span className="bg-grad absolute inset-0" />}
            <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/0 to-black/0" />
            <span className="absolute left-1/2 top-1/2 grid h-[76px] w-[76px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-[#0b0b10] shadow-[0_18px_40px_-10px_rgb(0_0_0/0.6)] transition-transform duration-300 group-hover:scale-105 group-active:scale-95">
              <Play size={32} fill="currentColor" className="ml-1" aria-hidden />
            </span>
            <span className="relative mb-4 self-center rounded-full bg-black/55 px-3.5 py-1.5 text-[13px] font-semibold text-white backdrop-blur">{t('reviews.tapSound')}</span>
          </button>
        )}
      </div>
      <figcaption className="mt-3 px-1">
        <span className="flex flex-wrap items-center gap-2">
          {item.person && <span className="text-[18px] font-bold leading-tight tracking-[-0.01em]">{item.person}</span>}
          {item.lang === 'te' && <span className="badge bg-surface-2 py-0.5 text-[12px] text-ink-2">తెలుగు</span>}
        </span>
        {(item.role || item.role_te) && <span className="mt-0.5 block text-[14px] font-medium leading-snug text-ink-3">{tr(item, 'role')}</span>}
        {client && (
          <Link to={`/clients/${client.slug}`} className="press -ml-1 mt-1 inline-flex min-h-[44px] items-center gap-1 px-1 text-[15px] font-semibold text-accent-ink" lang={lang}>
            {client.name} · {t('reviews.viewClient')} <ChevronRight size={17} />
          </Link>
        )}
      </figcaption>
    </figure>
  )
}

/** Every testimonial across clients (client order), for the reviews strips. */
export function useTestimonials() {
  const c = useContent()
  return c.clients.flatMap((cl) => cl.testimonials.map((t) => ({ t, client: cl })))
}

/* ---------- client card (grid) ---------- */

export function ClientCard({ c, websites }: { c: Client; websites: Website[] }) {
  const { t, tr } = useLang()
  const site = websites.find((w) => c.websites.includes(w.slug))
  const review = c.testimonials[0]
  const social = sortedSocial(c).find((s) => socialShot(c, s, 'desktop'))
  const visual = review ? (
    <div className="relative grid h-full place-items-center">
      <img src={posterSrc(review, 360)} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover object-[50%_30%]" />
      <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/70 to-black/0" />
      <span className="relative grid h-14 w-14 place-items-center rounded-full bg-white/95 text-[#0b0b10] shadow-lift">
        <Play size={24} fill="currentColor" className="ml-0.5" aria-hidden />
      </span>
      <span className="absolute bottom-3 left-3 rounded-full bg-black/55 px-3 py-1 text-[13px] font-semibold text-white backdrop-blur">{t('clients.withReview')}</span>
    </div>
  ) : site && hasAsset(desktopShot(site)) ? (
    <div className="flex h-full items-end justify-center px-[9%] pt-[7%]">
      <Laptop className="w-full">
        <ShotImage src={desktopShot(site)} alt={`${c.name} website`} width={640} height={400} sizes="(min-width: 1024px) 340px, 80vw" fallbackSite={c} compact />
      </Laptop>
    </div>
  ) : social ? (
    <div className="flex h-full items-end justify-center px-[9%] pt-[7%]">
      <Laptop className="w-full">
        <ShotImage src={socialShot(c, social, 'desktop')} alt={`${c.name} on ${PLATFORM_NAME[social.platform]}`} width={640} height={400} sizes="(min-width: 1024px) 340px, 80vw" fallbackSite={c} compact />
      </Laptop>
    </div>
  ) : (
    <div className="grid h-full place-items-center">
      <ClientLogo site={c} size={84} className="shadow-lift" />
    </div>
  )
  return (
    <Link to={`/clients/${c.slug}`} className="card press group flex h-full flex-col overflow-hidden transition-shadow duration-300 hover:shadow-lift" data-testid="client-card">
      <div className="bg-grad-soft relative aspect-[16/10] overflow-hidden bg-surface-2">{visual}</div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-center gap-3">
          <ClientLogo site={c} size={44} />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[18px] font-bold leading-tight tracking-[-0.02em]">{c.name}</h3>
            {(c.kind || c.kind_te) && <p className="truncate text-[14px] font-medium text-ink-3">{tr(c, 'kind')}</p>}
          </div>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-surface-2 transition-transform duration-300 group-hover:translate-x-0.5">
            <ChevronRight size={19} />
          </span>
        </div>
        <ServiceChips services={c.services} size="sm" />
      </div>
    </Link>
  )
}

/* ---------- social account card ---------- */

const PLATFORM_BTN: Record<SocialPlatform, string> = {
  instagram: 'bg-[linear-gradient(115deg,#f9ce34_0%,#ee2a7b_45%,#6228d7_100%)] text-white',
  facebook: 'bg-[#0866FF] text-white',
  youtube: 'bg-[#FF0000] text-white',
}

/** One client, every account we run: platform switcher, laptop + phone screenshots, "Open profile". */
export function SocialClientCard({ c, showClientLink = true }: { c: Client; showClientLink?: boolean }) {
  const { t, tr } = useLang()
  const list = sortedSocial(c)
  const [pick, setPick] = useState<SocialPlatform>(() => (list.find((s) => hasSocialShot(c, s)) ?? list[0])?.platform ?? 'instagram')
  const s = list.find((x) => x.platform === pick) ?? list[0]
  if (!s) return null
  const desk = socialShot(c, s, 'desktop')
  const mob = socialShot(c, s, 'mobile')
  return (
    <article className="card flex h-full flex-col overflow-hidden" data-testid="social-account">
      <div className="bg-grad-soft relative bg-surface-2 px-[6%] pb-[6%] pt-[6%]">
        {desk ? (
          <div className="relative">
            <Laptop className={mob ? 'w-[86%]' : 'mx-auto w-[94%]'}>
              <ShotImage src={desk} alt={`${c.name} ${PLATFORM_NAME[s.platform]} page on a laptop`} width={720} height={450} sizes="(min-width: 1024px) 460px, 86vw" fallbackSite={c} compact />
            </Laptop>
            {mob && (
              <Phone className="absolute -bottom-[3%] right-0 w-[25%]">
                <ShotImage src={mob} alt={`${c.name} ${PLATFORM_NAME[s.platform]} page on a phone`} width={240} height={520} sizes="130px" fallbackSite={c} compact />
              </Phone>
            )}
          </div>
        ) : mob ? (
          <div className="flex aspect-[16/11] items-center justify-center gap-[8%]">
            <ClientLogo site={c} size={80} className="shadow-lift" />
            <Phone className="w-[30%]">
              <ShotImage src={mob} alt={`${c.name} ${PLATFORM_NAME[s.platform]} page on a phone`} width={240} height={520} sizes="150px" fallbackSite={c} compact />
            </Phone>
          </div>
        ) : (
          <div className="flex aspect-[16/11] flex-col items-center justify-center gap-3 text-center">
            <ClientLogo site={c} size={84} className="shadow-lift" />
            <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-[14px] font-semibold shadow-card">
              <BrandIcon name={s.platform} size={18} brandColor /> {s.handle || PLATFORM_NAME[s.platform]}
            </span>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-center gap-3">
          <ClientLogo site={c} size={44} />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[18px] font-bold leading-tight tracking-[-0.02em]">{c.name}</h3>
            {(c.kind || c.kind_te) && <p className="truncate text-[14px] font-medium text-ink-3">{tr(c, 'kind')}</p>}
          </div>
        </div>
        {list.length > 1 && (
          <div role="tablist" aria-label={c.name} className="flex gap-1.5 rounded-full bg-surface-2 p-1">
            {list.map((x) => (
              <button
                key={x.platform}
                type="button"
                role="tab"
                aria-selected={x.platform === s.platform}
                onClick={() => setPick(x.platform)}
                className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold transition-colors ${x.platform === s.platform ? 'bg-surface text-ink shadow-card' : 'text-ink-3'}`}
              >
                <BrandIcon name={x.platform} size={18} brandColor={x.platform === s.platform} aria-hidden />
                <span className="hidden min-[400px]:inline">{PLATFORM_NAME[x.platform]}</span>
              </button>
            ))}
          </div>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-2">
          <a href={s.url} target="_blank" rel="noopener noreferrer" className={`btn min-h-[48px] flex-1 px-4 text-[16px] ${PLATFORM_BTN[s.platform]}`} data-testid="open-profile">
            <BrandIcon name={s.platform} size={19} aria-hidden /> {t('social.openProfile')} <ArrowUpRight size={17} />
          </a>
          {showClientLink && (
            <Link to={`/clients/${c.slug}`} className="btn-ghost min-h-[48px] px-4 text-[15px]" aria-label={`${c.name} – ${t('clients.weDid')}`}>
              {t('clients.view')} <ChevronRight size={17} />
            </Link>
          )}
        </div>
      </div>
    </article>
  )
}

/** Small honest tile for clients whose pages we run but have no screenshot/link yet. */
export function ClientTile({ c }: { c: Client }) {
  const { t, tr } = useLang()
  return (
    <Link to={`/clients/${c.slug}`} className="press flex min-h-[64px] items-center gap-3 rounded-[20px] bg-surface p-2.5 pr-4 shadow-card hairline hover:shadow-lift" data-testid="client-tile">
      <ClientLogo site={c} size={44} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[16px] font-semibold leading-tight">{c.name}</span>
        {(c.kind || c.kind_te) && <span className="block truncate text-[13px] font-medium text-ink-3">{tr(c, 'kind')}</span>}
      </span>
      <span className="flex shrink-0 -space-x-1.5" aria-label={c.services.map((s) => t(SVC_KEY[s])).join(', ')}>
        {SERVICE_IDS.filter((s) => c.services.includes(s)).map((s) => {
          const look = lookFor(s)
          const Icon = look.icon
          return (
            <span key={s} className="grid h-7 w-7 place-items-center rounded-full text-white ring-2 ring-surface" style={{ background: look.tone }} title={t(SVC_KEY[s])}>
              <Icon size={14} aria-hidden />
            </span>
          )
        })}
      </span>
      <ChevronRight size={18} className="shrink-0 text-ink-3" aria-hidden />
    </Link>
  )
}

export { shotPath }
