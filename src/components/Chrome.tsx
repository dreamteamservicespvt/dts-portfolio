import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { ArrowUp, Moon, Sun } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useContent } from '../data/content'
import { useLang } from '../i18n/lang'
import { WhatsAppIcon, type BrandName } from '../lib/brandIcons'
import { DTS_MAP_LINK, PHONE_DISPLAY, PHONE_TEL, waTo } from '../lib/site'
import { useTheme, LIGHT_THEME_ENABLED } from '../lib/theme'
import { Logo } from './Media'
import { MenuButton, MobileMenu } from './MobileMenu'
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
  if (!LIGHT_THEME_ENABLED) return null
  return (
    <button data-theme-toggle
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
  const [menu, setMenu] = useState(false)
  const closeMenu = useCallback(() => setMenu(false), [])
  // founder 21 Dec: on phones the bar slides away while reading down the page and comes back on the way up
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    let last = window.scrollY
    const on = () => {
      const y = window.scrollY
      // phones on Home / Ads: the bar stays see-through over the hero, glass only after it
      const heroPage = window.location.pathname === '/' || window.location.pathname.startsWith('/ads') || window.location.pathname.startsWith('/social')
      const phone = window.matchMedia('(max-width: 767px)').matches
      setScrolled(y > (heroPage && phone ? window.innerHeight * 0.85 : 8))
      const d = y - last
      if (Math.abs(d) < 6) return
      last = y
      setHidden(d > 0 && y > 96)
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => setHidden(false), [pathname])
  const hide = hidden && !menu
  return (
    <header
      data-hidden={hide || undefined}
      onFocusCapture={() => setHidden(false)}
      className={`sticky top-0 transition-[background-color,border-color,transform] duration-300 ease-out ${hide ? 'max-md:-translate-y-full' : ''} ${menu ? 'z-[80] border-b border-transparent bg-canvas/0' : scrolled ? 'z-50 glass hairline-b' : 'z-50 border-b border-transparent bg-canvas/0'}`}>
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
          {/* very small phones: the theme switch lives in the menu */}
          <ThemeToggle className="max-[379px]:hidden" />
          <LangToggle />
          <MenuButton open={menu} onClick={() => setMenu((o) => !o)} />
          <a href={waTo('Hi Dream Team Services, I want to know more.')} target="_blank" rel="noopener noreferrer" className="btn-wa hidden min-h-[44px] px-5 text-[15px] xl:inline-flex">
            <WhatsAppIcon size={19} /> {t('cta.whatsappShort')}
          </a>
        </div>
      </div>
      <MobileMenu open={menu} onClose={closeMenu} />
    </header>
  )
}

export function FloatingActions() {
  const { t } = useLang()
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 200, damping: 30, restDelta: 0.001 })
  const dash = useTransform(progress, (v) => `${Math.max(0.001, v) * 113.1} 113.1`)
  const [show, setShow] = useState(false)
  const [hidden, setHidden] = useState(false)
  const { pathname } = useLocation()
  // Home and the /ads hero carry their own WhatsApp call: the floating one waits until the hero is scrolled away
  const home = pathname === '/' || pathname === '/ads' || (pathname.startsWith('/ads/') && !pathname.startsWith('/ads/videos'))
  useEffect(() => {
    // The /ads price gallery has its own WhatsApp button: hide the floating pair while it fills the screen
    const on = () => {
      // also the home "Websites we built" full-screen slider (its corner holds the slide number)
      const covered = ['prices', 'work-stage', 'sector-pin', 'ad-stage', 'sx-stage'].some((id) => {
        const r = document.getElementById(id)?.getBoundingClientRect()
        return !!r && r.top < innerHeight * 0.55 && r.bottom > innerHeight * 0.45
      })
      setShow(window.scrollY > 600 && !covered)
      setHidden(covered)
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  // Home hero already has the big WhatsApp button: the floating one appears once the hero is scrolled away
  return (
    <div data-float className="pointer-events-none fixed bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+14px)] right-4 z-40 flex flex-col items-center gap-3 sm:right-6 lg:bottom-6">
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
      {(!home || show) && !hidden && (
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

const SOCIAL_NAME: Partial<Record<string, string>> = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube', linkedin: 'LinkedIn' }

/** Dark footer (reference: big faint brand word on top, brand + four link columns, small bottom row). Same look on every page and theme. */
export function Footer() {
  const { t, tr } = useLang()
  const c = useContent()
  const co = c.company
  const links = co.social as Record<string, string | undefined>
  const social = SOCIAL.filter((s) => links[s])
  const work: { to: string; label: string }[] = [
    { to: '/ads/videos', label: t('nav.videos') },
    { to: '/websites', label: t('nav.websites') },
    { to: '/clients', label: t('nav.clients') },
    { to: '/offers', label: t('nav.offers') },
  ]
  return (
    <footer className="ft">
      <p aria-hidden className="ft-word">
        DREAM TEAM
      </p>
      <div className="ft-inner">
        <div className="ft-grid">
          <div className="ft-brand">
            <Link to="/" aria-label="Dream Team Services, home">
              <img src="/brand/logo-on-dark.png" width={368} height={181} alt="Dream Team Services" className="ft-logo" decoding="async" loading="lazy" />
            </Link>
            <p className="ft-about">{t('footer.about')}</p>
          </div>
          <nav className="ft-col" aria-labelledby="ft-services">
            <h2 id="ft-services">{t('footer.services')}</h2>
            <ul>
              {c.services.map((s) => (
                <li key={s.id}>
                  <Link to={`/${s.id}`}>{tr(s, 'name')}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav className="ft-col" aria-labelledby="ft-work">
            <h2 id="ft-work">{t('footer.work')}</h2>
            <ul>
              {work.map((w) => (
                <li key={w.to}>
                  <Link to={w.to}>{w.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="ft-col ft-contact">
            <h2>{t('footer.contact')}</h2>
            <ul>
              <li>
                <a href={waTo()} target="_blank" rel="noopener noreferrer">
                  WhatsApp {PHONE_DISPLAY}
                </a>
              </li>
              <li>
                {/* tel: = the phone's dial pad opens with the number */}
                <a href={`tel:${PHONE_TEL}`} data-testid="footer-call">Call {PHONE_DISPLAY}</a>
              </li>
              <li>
                {/* founder 21 Dec: the city opens our Google profile (map) */}
                <a href={DTS_MAP_LINK} target="_blank" rel="noopener noreferrer" data-testid="footer-map">
                  {tr(co, 'city')}
                </a>
              </li>
            </ul>
          </div>
          {social.length > 0 && (
            <div className="ft-col">
              <h2>{t('footer.follow')}</h2>
              <ul>
                {social.map((s) => (
                  <li key={s}>
                    <a href={links[s]} target="_blank" rel="noopener noreferrer">
                      {SOCIAL_NAME[s] ?? s}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className="ft-bottom">
          <p>
            © {new Date().getFullYear()} {co.name}. {t('footer.rights')}
          </p>
          <a href={co.website} target="_blank" rel="noopener noreferrer">
            {t('footer.credit')}
          </a>
        </div>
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
      // home has its own "space" loader; never stack two intros
      const path = window.location.pathname
      if (path === '/') return false
      // /ads has its own reel-ring loader
      if (path.startsWith('/ads') && !path.startsWith('/ads/videos')) return false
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
