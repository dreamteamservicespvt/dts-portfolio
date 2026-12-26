import { AnimatePresence, motion, useReducedMotion, type PanInfo } from 'motion/react'
import { ArrowUpRight, BadgePercent, Clapperboard, Code2, Film, House, Megaphone, MonitorSmartphone, Palette, Projector, UsersRound } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { NavLink, useLocation } from 'react-router-dom'
import { useLang } from '../i18n/lang'
import type { StringKey } from '../i18n/strings'

/** Phone / tablet navigation (founder 21 Dec: hamburger + sidebar instead of the bottom tab bar). */
const ITEMS: { to: string; key: StringKey; icon: typeof House }[] = [
  { to: '/', key: 'nav.home', icon: House },
  { to: '/ads', key: 'nav.ads', icon: Clapperboard },
  { to: '/ads/videos', key: 'nav.videos', icon: Film },
  { to: '/cinematic', key: 'nav.cinematic', icon: Projector },
  { to: '/websites', key: 'nav.websites', icon: MonitorSmartphone },
  { to: '/software', key: 'nav.software', icon: Code2 },
  { to: '/social', key: 'nav.social', icon: Megaphone },
  { to: '/design', key: 'nav.design', icon: Palette },
  { to: '/offers', key: 'nav.offers', icon: BadgePercent },
  { to: '/clients', key: 'nav.clients', icon: UsersRound },
]

const active = (pathname: string, to: string) =>
  to === '/' ? pathname === '/' : to === '/ads' && pathname.startsWith('/ads/videos') ? false : pathname === to || pathname.startsWith(`${to}/`)

/** Three lines: on open they squeeze to the middle, then turn into an X; on close the same in reverse. */
export function MenuButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  const { t } = useLang()
  const reduce = useReducedMotion()
  const d = reduce ? 0 : 0.5
  const tm = [0, 0.45, 1]
  const e = [0.65, 0, 0.35, 1] as const
  const outer = (dir: 1 | -1) => ({
    y: open ? [dir * 6, 0, 0] : [0, 0, dir * 6],
    rotate: open ? [0, 0, dir * 45] : [dir * 45, 0, 0],
  })
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={t('nav.menu')}
      aria-expanded={open}
      aria-controls="mobile-menu"
      data-testid="menu-button"
      whileTap={{ scale: 0.88 }}
      className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink hairline transition-colors duration-300 lg:hidden ${open ? 'bg-ink/[0.08]' : 'bg-surface-2'}`}
    >
      <span aria-hidden className="relative block h-[2px] w-[20px]">
        <motion.span className="absolute inset-0 rounded-full bg-current" initial={false} animate={outer(-1)} transition={{ duration: d, times: tm, ease: e }} />
        <motion.span
          className="absolute inset-0 rounded-full bg-current"
          initial={false}
          animate={{ scaleX: open ? 0 : 1, opacity: open ? 0 : 1 }}
          transition={{ duration: d * 0.45, delay: open ? 0 : d * 0.55, ease: e }}
        />
        <motion.span className="absolute inset-0 rounded-full bg-current" initial={false} animate={outer(1)} transition={{ duration: d, times: tm, ease: e }} />
      </span>
    </motion.button>
  )
}

export function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLang()
  const { pathname } = useLocation()
  const reduce = useReducedMotion()
  const panelRef = useRef<HTMLDivElement>(null)
  const firstPath = useRef(pathname)

  // close on page change
  useEffect(() => {
    if (pathname !== firstPath.current) {
      firstPath.current = pathname
      onClose()
    }
  }, [pathname, onClose])

  // Esc, focus trap, scroll lock, focus back to the button
  useEffect(() => {
    if (!open) return
    const back = document.activeElement as HTMLElement | null
    const html = document.documentElement
    const prev = html.style.overflow
    html.style.overflow = 'hidden'
    const focusables = () => [
      ...Array.from(document.querySelectorAll<HTMLElement>('[data-testid=menu-button]')),
      ...Array.from(panelRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? []),
    ]
    const raf = requestAnimationFrame(() => focusables()[1]?.focus({ preventScroll: true }))
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose()
      if (e.key !== 'Tab') return
      const f = focusables()
      if (!f.length) return
      const i = f.indexOf(document.activeElement as HTMLElement)
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus() }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('keydown', onKey)
      html.style.overflow = prev
      if (back && !panelRef.current?.contains(back)) back.focus?.({ preventScroll: true })
    }
  }, [open, onClose])

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > 90 || info.velocity.x > 500) onClose()
  }

  const ease = [0.32, 0.72, 0, 1] as const
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <motion.button
            type="button"
            aria-label={t('share.close')}
            tabIndex={-1}
            onClick={onClose}
            className="absolute inset-0 bg-black/55 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          />
          <motion.div
            ref={panelRef}
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label={t('nav.menu')}
            data-testid="mobile-menu"
            className="mm-panel absolute inset-y-0 right-0 flex w-[min(88vw,400px)] flex-col overflow-hidden"
            initial={reduce ? { opacity: 0 } : { clipPath: 'circle(0px at calc(100% - 38px) 32px)' }}
            animate={reduce ? { opacity: 1 } : { clipPath: 'circle(150% at calc(100% - 38px) 32px)' }}
            exit={reduce ? { opacity: 0 } : { clipPath: 'circle(0px at calc(100% - 38px) 32px)', transition: { duration: 0.45, ease: [0.65, 0, 0.35, 1] } }}
            transition={{ duration: 0.7, ease }}
            drag={reduce ? false : 'x'}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: 0, right: 0.6 }}
            onDragEnd={onDragEnd}
          >
            <div aria-hidden className="mm-glow" />
            <div className="relative h-[72px] shrink-0" aria-hidden />
            <p className="relative px-6 pb-2 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-3">{t('nav.menu')}</p>
            <nav aria-label="Menu" className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4">
              <ul>
                {ITEMS.map(({ to, key, icon: Icon }, i) => {
                  const on = active(pathname, to)
                  return (
                    <motion.li
                      key={to}
                      initial={reduce ? false : { opacity: 0, y: 26 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.6, ease, delay: reduce ? 0 : 0.18 + i * 0.045 }}
                    >
                      <NavLink
                        to={to}
                        onClick={() => on && onClose()}
                        aria-current={on ? 'page' : undefined}
                        className={`mm-link press group relative flex items-center gap-4 rounded-2xl px-3 py-[11px] ${on ? 'is-on' : ''}`}
                      >
                        <span className="w-6 font-mono text-[11px] font-semibold tabular-nums text-ink-3">{String(i + 1).padStart(2, '0')}</span>
                        <span className="mm-icon grid h-10 w-10 shrink-0 place-items-center rounded-xl">
                          <Icon size={20} strokeWidth={on ? 2.3 : 1.9} aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[21px] font-semibold tracking-[-0.01em]">{t(key)}</span>
                        <ArrowUpRight size={18} className="mm-arrow shrink-0" aria-hidden />
                      </NavLink>
                    </motion.li>
                  )
                })}
              </ul>
            </nav>

            <div className="h-[calc(env(safe-area-inset-bottom)+16px)] shrink-0" />
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
