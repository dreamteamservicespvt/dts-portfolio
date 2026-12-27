import { AnimatePresence, motion, useReducedMotion, type PanInfo } from 'motion/react'
import { ArrowUpRight, Phone, IndianRupee, ChevronDown, Code2, Film, House, Megaphone, MonitorSmartphone, Palette, Projector, UsersRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { portal } from '../lib/portal'
import { NavLink, useLocation } from 'react-router-dom'
import '@fontsource-variable/nunito'
import { useLang } from '../i18n/lang'
import { PHONE_TEL, waTo } from '../lib/site'
import { WhatsAppIcon } from '../lib/brandIcons'
import type { StringKey } from '../i18n/strings'

/** Phone / tablet navigation (founder 21 Dec: hamburger + sidebar instead of the bottom tab bar). */
type Item = { to: string; key: StringKey; icon: typeof House; kids?: { to: string; key: StringKey; icon: typeof House }[] }
const ITEMS: Item[] = [
  { to: '/', key: 'nav.home', icon: House },
  { to: '/ads', key: 'nav.ads', icon: IndianRupee },
  {
    to: '/ads/videos', key: 'nav.videos', icon: Film,
    kids: [
      { to: '/ads/videos', key: 'nav.adVideos', icon: Film },
      { to: '/cinematic', key: 'nav.cinematic', icon: Projector },
    ],
  },
  { to: '/websites', key: 'nav.websites', icon: MonitorSmartphone },
  { to: '/software', key: 'nav.software', icon: Code2 },
  { to: '/social', key: 'nav.social', icon: Megaphone },
  { to: '/design', key: 'nav.design', icon: Palette },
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
  const [drop, setDrop] = useState<string | null>(null)
  useEffect(() => {
    if (open) setDrop(ITEMS.find((it) => it.kids?.some((k) => active(pathname, k.to)))?.to ?? null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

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
    html.dataset.menu = 'open'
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
      delete html.dataset.menu
      if (back && !panelRef.current?.contains(back)) back.focus?.({ preventScroll: true })
    }
  }, [open, onClose])

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > 90 || info.velocity.x > 500) onClose()
  }

  const ease = [0.32, 0.72, 0, 1] as const
  return portal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <motion.button
            type="button"
            aria-label={t('share.close')}
            tabIndex={-1}
            onClick={onClose}
            className="absolute inset-0 bg-black/30"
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
            className="mm-panel absolute inset-0 flex flex-col overflow-hidden"
            initial={reduce ? { opacity: 0 } : { clipPath: 'circle(0px at calc(100% - 38px) 32px)' }}
            animate={reduce ? { opacity: 1 } : { clipPath: 'circle(150% at calc(100% - 38px) 32px)' }}
            exit={reduce ? { opacity: 0 } : { clipPath: 'circle(0px at calc(100% - 38px) 32px)', transition: { duration: 0.45, ease: [0.65, 0, 0.35, 1] } }}
            transition={{ duration: 0.7, ease }}
            drag={reduce ? false : 'x'}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: 0, right: 0.6 }}
            onDragEnd={onDragEnd}
          >
            <div aria-hidden className="mm-aurora"><i /><i /><i /></div>
            <div aria-hidden className="mm-sheen" />
            <div className="relative h-[72px] shrink-0" aria-hidden />
            <motion.p
              className="mm-label relative mx-auto w-full max-w-[560px] px-6 pb-3 text-[13px] font-light uppercase tracking-[0.42em] text-ink-2"
              initial={reduce ? false : { opacity: 0, letterSpacing: '0.9em' }}
              animate={{ opacity: 1, letterSpacing: '0.42em' }}
              transition={{ duration: 0.9, ease, delay: reduce ? 0 : 0.15 }}
            >
              {t('nav.menu')}
            </motion.p>
            <nav aria-label="Menu" className="relative mx-auto min-h-0 w-full max-w-[560px] flex-1 overflow-y-auto overscroll-contain px-3 pb-4">
              <ul>
                {ITEMS.map(({ to, key, icon: Icon, kids }, i) => {
                  const on = kids ? kids.some((k) => active(pathname, k.to)) : active(pathname, to)
                  const delay = reduce ? 0 : 0.2 + i * 0.05
                  return (
                    <li key={to}>
                      {kids ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setDrop((d) => (d === to ? null : to))}
                            aria-expanded={drop === to}
                            aria-controls={`mm-sub-${i}`}
                            data-testid="menu-videos"
                            className={`mm-link press group relative flex w-full items-center gap-4 rounded-2xl px-3 py-[10px] text-left ${on ? 'is-on' : ''}`}
                          >
                            {on && <motion.span aria-hidden className="mm-bar" initial={reduce ? false : { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 22, delay: delay + 0.2 }} />}
                            <motion.span
                              className="mm-icon grid h-10 w-10 shrink-0 place-items-center rounded-xl"
                              initial={reduce ? false : { scale: 0.4, rotate: -25, opacity: 0 }}
                              animate={{ scale: 1, rotate: 0, opacity: 1 }}
                              transition={{ type: 'spring', stiffness: 380, damping: 20, delay }}
                            >
                              <Icon size={20} strokeWidth={on ? 2.3 : 1.9} aria-hidden />
                            </motion.span>
                            <span className="min-w-0 flex-1 overflow-hidden py-[2px]">
                              <motion.span
                                className="block truncate text-[21px] font-semibold tracking-[0.005em]"
                                initial={reduce ? false : { y: '110%', rotate: 4, filter: 'blur(6px)' }}
                                animate={{ y: '0%', rotate: 0, filter: 'blur(0px)' }}
                                transition={{ duration: 0.7, ease, delay }}
                              >
                                {t(key)}
                              </motion.span>
                            </span>
                            <motion.span aria-hidden className="mm-arrow-d shrink-0" animate={{ rotate: drop === to ? 180 : 0 }} transition={{ type: 'spring', stiffness: 320, damping: 22 }}>
                              <ChevronDown size={20} />
                            </motion.span>
                          </button>
                          <AnimatePresence initial={false}>
                            {drop === to && (
                              <motion.ul
                                id={`mm-sub-${i}`}
                                className="mm-sub overflow-hidden"
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: reduce ? 0 : 0.45, ease }}
                              >
                                {kids.map((k, j) => {
                                  const kon = active(pathname, k.to) && (k.to !== '/ads/videos' || pathname.startsWith('/ads/videos'))
                                  return (
                                    <motion.li key={k.to} initial={reduce ? false : { opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.45, ease, delay: reduce ? 0 : 0.08 + j * 0.06 }}>
                                      <NavLink
                                        to={k.to}
                                        end
                                        onClick={() => kon && onClose()}
                                        aria-current={kon ? 'page' : undefined}
                                        className={`mm-link mm-kid press relative flex items-center gap-3 rounded-xl py-[9px] pl-[30px] pr-3 ${kon ? 'is-on' : ''}`}
                                      >
                                        <k.icon size={17} strokeWidth={1.9} aria-hidden className="shrink-0 opacity-80" />
                                        <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">{t(k.key)}</span>
                                        <ArrowUpRight size={16} className="mm-arrow shrink-0" aria-hidden />
                                      </NavLink>
                                    </motion.li>
                                  )
                                })}
                              </motion.ul>
                            )}
                          </AnimatePresence>
                        </>
                      ) : (
                        <NavLink
                          to={to}
                          onClick={() => on && onClose()}
                          aria-current={on ? 'page' : undefined}
                          className={`mm-link press group relative flex items-center gap-4 rounded-2xl px-3 py-[10px] ${on ? 'is-on' : ''}`}
                        >
                          {on && <motion.span aria-hidden className="mm-bar" initial={reduce ? false : { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 22, delay: delay + 0.2 }} />}
                          <motion.span
                            className="mm-icon grid h-10 w-10 shrink-0 place-items-center rounded-xl"
                            initial={reduce ? false : { scale: 0.4, rotate: -25, opacity: 0 }}
                            animate={{ scale: 1, rotate: 0, opacity: 1 }}
                            transition={{ type: 'spring', stiffness: 380, damping: 20, delay }}
                          >
                            <Icon size={20} strokeWidth={on ? 2.3 : 1.9} aria-hidden />
                          </motion.span>
                          <span className="min-w-0 flex-1 overflow-hidden py-[2px]">
                            <motion.span
                              className="block truncate text-[21px] font-semibold tracking-[0.005em]"
                              initial={reduce ? false : { y: '110%', rotate: 4, filter: 'blur(6px)' }}
                              animate={{ y: '0%', rotate: 0, filter: 'blur(0px)' }}
                              transition={{ duration: 0.7, ease, delay }}
                            >
                              {t(key)}
                            </motion.span>
                          </span>
                          <ArrowUpRight size={18} className="mm-arrow shrink-0" aria-hidden />
                        </NavLink>
                      )}
                    </li>
                  )
                })}
              </ul>
            </nav>

            <motion.div
              className="relative mx-auto flex w-full max-w-[560px] shrink-0 gap-2 px-4 pt-3"
              initial={reduce ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease, delay: reduce ? 0 : 0.2 + ITEMS.length * 0.05 }}
            >
              <a href={waTo()} target="_blank" rel="noopener noreferrer" className="mm-cta press flex h-12 flex-1 items-center justify-center gap-2 rounded-full text-[15px] font-bold text-white" data-testid="menu-whatsapp">
                <WhatsAppIcon size={19} /> 99599 35203
              </a>
              <a href={`tel:${PHONE_TEL}`} aria-label="Call 99599 35203" className="mm-call press grid h-12 w-12 place-items-center rounded-full text-ink">
                <Phone size={19} aria-hidden />
              </a>
            </motion.div>
            <div className="h-[calc(env(safe-area-inset-bottom)+16px)] shrink-0" />
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
  )
}
