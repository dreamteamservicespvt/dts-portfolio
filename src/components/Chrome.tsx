import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { ArrowUp, ArrowUpRight, Clapperboard, House, MapPin, Megaphone, MonitorSmartphone, Moon, Phone as PhoneIcon, Sun, UsersRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useContent } from '../data/content'
import { useLang } from '../i18n/lang'
import { BrandIcon, WhatsAppIcon, type BrandName } from '../lib/brandIcons'
import { PHONE_DISPLAY, PHONE_TEL, waTo } from '../lib/site'
import { useTheme } from '../lib/theme'
import { Logo } from './Media'
import type { StringKey } from '../i18n/strings'

const NAV: { to: string; key: StringKey }[] = [
  { to: '/ads', key: 'nav.ads' },
  { to: '/ads/videos', key: 'nav.videos' },
  { to: '/websites', key: 'nav.websites' },
  { to: '/software', key: 'nav.software' },
  { to: '/social', key: 'nav.social' },
  { to: '/design', key: 'nav.design' },
  { to: '/offers', key: 'nav.offers' },
  { to: '/clients', key: 'nav.clients' },
]

const isActive = (pathname: string, to: string) =>
  to === '/' ? pathname === '/' : to === '/ads' && pathname.startsWith('/ads/videos') ? false : pathname === to || pathname.startsWith(`${to}/`)

export function LangToggle({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useLang()
  return (
    <div role="radiogroup" aria-label={t('lang.switch')} className={`relative flex h-11 items-center rounded-full bg-surface-2 p-1 hairline ${className}`}>
      {(['en', 'te'] as const).map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={lang === l}
          onClick={() => setLang(l)}
          className={`relative z-10 h-9 min-w-[48px] rounded-full px-3 text-[15px] font-semibold transition-colors duration-200 ${lang === l ? 'text-ink' : 'text-ink-3'}`}
          lang={l}
        >
          {lang === l && <motion.span layoutId="lang-thumb" className="absolute inset-0 -z-10 rounded-full bg-surface shadow-card" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
          {l === 'en' ? 'EN' : 'తెలుగు'}
        </button>
      ))}
    </div>
  )
}

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { t } = useLang()
  const { theme, toggle } = useTheme()
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={dark ? t('theme.toLight') : t('theme.toDark')}
      title={t('theme.switch')}
      className={`press relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 text-ink hairline ${className}`}
      data-testid="theme-toggle"
    >
      <AnimatePresence initial={false} mode="wait">
        <motion.span key={theme} initial={{ rotate: -90, opacity: 0, scale: 0.6 }} animate={{ rotate: 0, opacity: 1, scale: 1 }} exit={{ rotate: 90, opacity: 0, scale: 0.6 }} transition={{ type: 'spring', stiffness: 420, damping: 28 }} className="grid place-items-center">
          {dark ? <Moon size={19} strokeWidth={2.2} /> : <Sun size={20} strokeWidth={2.2} />}
        </motion.span>
      </AnimatePresence>
    </button>
  )
}

export function TopBar() {
  const { t } = useLang()
  const { pathname } = useLocation()
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return (
    <header className={`sticky top-0 z-50 transition-[background-color,border-color] duration-300 ${scrolled ? 'glass hairline-b' : 'border-b border-transparent bg-canvas/0'}`}>
      <div className="container-x flex h-[64px] items-center justify-between gap-4">
        <Link to="/" className="press -ml-1 flex items-center rounded-xl p-1" aria-label="Dream Team Services – Home">
          <Logo variant="mark" className="h-[26px] w-auto sm:h-[30px]" />
        </Link>
        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV.map((n) => {
              const on = isActive(pathname, n.to)
              return (
                <li key={n.to}>
                  <NavLink to={n.to} className={`relative block whitespace-nowrap rounded-full px-3 py-2.5 text-[15px] font-semibold transition-colors xl:px-4 ${on ? 'text-ink' : 'text-ink-2 hover:text-ink'}`}>
                    {on && <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-full bg-surface-2 hairline" transition={{ type: 'spring', stiffness: 480, damping: 38 }} />}
                    {t(n.key)}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <LangToggle />
          <a href={waTo('Hi Dream Team Services, I want to know more.')} target="_blank" rel="noopener noreferrer" className="btn-wa hidden min-h-[44px] px-5 text-[15px] xl:inline-flex">
            <WhatsAppIcon size={19} /> {t('cta.whatsappShort')}
          </a>
        </div>
      </div>
    </header>
  )
}

const TABS: { to: string; key: StringKey; icon: typeof House }[] = [
  { to: '/', key: 'nav.home', icon: House },
  { to: '/ads', key: 'nav.ads', icon: Clapperboard },
  { to: '/websites', key: 'nav.websites', icon: MonitorSmartphone },
  { to: '/social', key: 'nav.social', icon: Megaphone },
  { to: '/clients', key: 'nav.clients', icon: UsersRound },
]

export function TabBar() {
  const { t } = useLang()
  const { pathname } = useLocation()
  return (
    <nav aria-label="Tabs" className="glass hairline-t fixed inset-x-0 bottom-0 z-50 pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid h-[66px] max-w-[560px] grid-cols-5 px-1">
        {TABS.map(({ to, key, icon: Icon }) => {
          const on = to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`)
          return (
            <li key={to}>
              <NavLink to={to} className={`press relative flex h-full flex-col items-center justify-center gap-1 rounded-2xl text-[12px] font-semibold leading-none transition-colors ${on ? 'text-accent-ink' : 'text-ink-3'}`} aria-current={on ? 'page' : undefined}>
                {on && <motion.span layoutId="tab-dot" className="absolute top-1 h-[3px] w-6 rounded-full bg-grad" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
                <Icon size={24} strokeWidth={on ? 2.3 : 1.9} aria-hidden />
                <span className="max-w-full truncate px-0.5">{t(key)}</span>
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export function FloatingActions() {
  const { t } = useLang()
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 200, damping: 30, restDelta: 0.001 })
  const dash = useTransform(progress, (v) => `${Math.max(0.001, v) * 113.1} 113.1`)
  const [show, setShow] = useState(false)
  const { pathname } = useLocation()
  const home = pathname === '/'
  useEffect(() => {
    const on = () => setShow(window.scrollY > 600)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  // Home hero already has the big WhatsApp button: the floating one appears once the hero is scrolled away
  return (
    <div className="pointer-events-none fixed bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+14px)] right-4 z-40 flex flex-col items-center gap-3 sm:right-6 lg:bottom-6">
      <AnimatePresence>
        {show && (
          <motion.button
            type="button"
            key="btt"
            onClick={() => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })}
            className="glass pointer-events-auto relative grid h-12 w-12 place-items-center rounded-full text-ink shadow-card hairline"
            aria-label={t('cta.backToTop')}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            whileTap={{ scale: 0.92 }}
          >
            <svg className="absolute inset-0 -rotate-90" viewBox="0 0 40 40" aria-hidden>
              <circle cx="20" cy="20" r="18" fill="none" stroke="rgb(var(--line) / 0.1)" strokeWidth="2.5" />
              <motion.circle cx="20" cy="20" r="18" fill="none" stroke="rgb(var(--accent))" strokeWidth="2.5" strokeLinecap="round" style={{ strokeDasharray: dash }} />
            </svg>
            <ArrowUp size={20} strokeWidth={2.4} />
          </motion.button>
        )}
      </AnimatePresence>
      <AnimatePresence>
      {(!home || show) && (
      <motion.a
        key="wa"
        href={waTo('Hi Dream Team Services, I want to know more.')}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t('cta.whatsapp')}
        className="pointer-events-auto grid h-[60px] w-[60px] place-items-center rounded-full bg-[#25D366] text-white shadow-[0_12px_30px_-8px_rgb(37_211_102/0.65),inset_0_1px_0_rgb(255_255_255/0.3)]"
        whileTap={{ scale: 0.92 }}
        initial={reduce ? false : { scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 24, delay: 0.4 }}
      >
        <WhatsAppIcon size={32} />
      </motion.a>
      )}
      </AnimatePresence>
    </div>
  )
}

const SOCIAL: BrandName[] = ['instagram', 'facebook', 'youtube', 'linkedin']

export function Footer() {
  const { t, tr } = useLang()
  const c = useContent()
  const co = c.company
  const links = co.social as Record<string, string | undefined>
  return (
    <footer className="mt-24 bg-surface-2/70 hairline-t pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+24px)] lg:pb-10">
      <div className="container-x grid gap-12 pt-16 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo variant="full" className="h-auto w-[180px]" />
          <p className="mt-5 max-w-sm text-[16px] text-ink-2">{t('footer.about')}</p>
          <div className="mt-6 flex gap-3">
            {SOCIAL.filter((s) => links[s]).map((s) => (
              <a key={s} href={links[s]} target="_blank" rel="noopener noreferrer" className="press grid h-12 w-12 place-items-center rounded-full bg-surface shadow-card hairline" aria-label={`Dream Team Services on ${s[0].toUpperCase()}${s.slice(1)}`}>
                <BrandIcon name={s} size={22} brandColor className={s === 'instagram' ? '' : ''} />
              </a>
            ))}
          </div>
        </div>
        <div>
          <h2 className="eyebrow mb-4">{t('footer.services')}</h2>
          <ul className="grid gap-1">
            {c.services.map((s) => (
              <li key={s.id}>
                <Link to={`/${s.id}`} className="inline-flex min-h-[44px] items-center text-[16px] font-medium text-ink-2 hover:text-ink">
                  {tr(s, 'name')}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/offers" className="inline-flex min-h-[44px] items-center text-[16px] font-medium text-ink-2 hover:text-ink">
                {t('nav.offers')}
              </Link>
            </li>
            <li>
              <Link to="/clients" className="inline-flex min-h-[44px] items-center text-[16px] font-medium text-ink-2 hover:text-ink">
                {t('nav.clients')}
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="eyebrow mb-4">{t('footer.contact')}</h2>
          <ul className="grid gap-1 text-[16px] font-medium text-ink-2">
            <li>
              <a href={waTo()} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-3 hover:text-ink">
                <WhatsAppIcon size={20} className="text-[#25D366]" /> {PHONE_DISPLAY}
              </a>
            </li>
            <li>
              <a href={`tel:${PHONE_TEL}`} className="inline-flex min-h-[44px] items-center gap-3 hover:text-ink">
                <PhoneIcon size={20} /> {PHONE_DISPLAY}
              </a>
            </li>
            <li className="inline-flex min-h-[44px] items-center gap-3">
              <MapPin size={20} /> {tr(co, 'city')}
            </li>
          </ul>
        </div>
      </div>
      <div className="container-x mt-12 flex flex-col gap-3 pt-6 text-[14px] text-ink-3 hairline-t sm:flex-row sm:items-center sm:justify-between">
        <p>
          © {new Date().getFullYear()} {co.name}. {t('footer.rights')}
        </p>
        <a href={co.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-ink-2 hover:text-ink">
          {t('footer.credit')} <ArrowUpRight size={16} />
        </a>
      </div>
    </footer>
  )
}

/** Intro: once per session, ≤2.2 s, skippable, never with reduced motion. */
export function Intro() {
  const { t } = useLang()
  const [on, setOn] = useState(() => {
    try {
      if (sessionStorage.getItem('dts.intro')) return false
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
      if (nav && (nav.type === 'reload' || nav.type === 'back_forward')) return false
      if (/bot|crawl|spider|lighthouse/i.test(navigator.userAgent)) return false
      return true
    } catch {
      return false
    }
  })
  useEffect(() => {
    try { sessionStorage.setItem('dts.intro', '1') } catch { /* ignore */ }
    if (!on) return
    const tm = window.setTimeout(() => setOn(false), 2200)
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOn(false)
    window.addEventListener('keydown', key)
    return () => {
      window.clearTimeout(tm)
      window.removeEventListener('keydown', key)
    }
  }, [on])
  return (
    <AnimatePresence>
      {on && (
        <motion.div
          key="intro"
          className="fixed inset-0 z-[100] grid place-items-center bg-canvas"
          data-testid="intro"
          exit={{ opacity: 0, y: -40, transition: { duration: 0.55, ease: [0.77, 0, 0.175, 1] } }}
        >
          <div className="flex flex-col items-center">
            <motion.div initial={{ opacity: 0, scale: 0.86, filter: 'blur(14px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} transition={{ duration: 0.9, ease: [0.23, 1, 0.32, 1] }}>
              <Logo variant="mark" className="h-auto w-[200px] sm:w-[260px]" />
            </motion.div>
            <motion.div className="bg-grad mt-6 h-[3px] rounded-full" initial={{ width: 0, opacity: 0 }} animate={{ width: 180, opacity: 1 }} transition={{ duration: 0.7, delay: 0.55, ease: [0.23, 1, 0.32, 1] }} />
            <motion.p className="mt-4 text-[13px] font-semibold uppercase tracking-[0.28em] text-ink-2" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.9 }}>
              Just dream big, we build it
            </motion.p>
          </div>
          <button type="button" onClick={() => setOn(false)} className="press absolute right-5 top-[max(20px,env(safe-area-inset-top))] min-h-[44px] rounded-full bg-surface-2 px-5 text-[15px] font-semibold text-ink-2 hairline" data-testid="intro-skip">
            {t('cta.skip')}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
