import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { MonitorDown, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLang } from '../i18n/lang'
import { platform, useInstall, type Platform } from '../lib/install'
import { portal } from '../lib/portal'

/** "Install app" button. Gone inside the installed app and once it is installed. */
export function InstallButton({ className = '', testId = 'install-app' }: { className?: string; testId?: string }) {
  const { t } = useLang()
  const { can, install } = useInstall()
  const [help, setHelp] = useState<Platform | null>(null)
  if (!can && !help) return null
  return (
    <>
      <button type="button" className={className} data-testid={testId} onClick={async () => (await install()) === 'help' && setHelp(platform())}>
        <MonitorDown size={17} strokeWidth={2.2} aria-hidden className="shrink-0" />
        <span>{t('install.button')}</span>
      </button>
      <InstallHelp on={help} onClose={() => setHelp(null)} />
    </>
  )
}

function InstallHelp({ on, onClose }: { on: Platform | null; onClose: () => void }) {
  const { t } = useLang()
  const reduce = useReducedMotion()
  const closeBtn = useRef<HTMLButtonElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!on) return
    const back = document.activeElement as HTMLElement | null
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', key)
    closeBtn.current?.focus({ preventScroll: true })
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', key)
      back?.focus?.({ preventScroll: true })
    }
  }, [on])
  return portal(
    <AnimatePresence>
      {on && (
        <motion.div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center" initial={{ opacity: 1 }} exit={{ opacity: 1 }}>
          <motion.button type="button" tabIndex={-1} aria-label={t('share.close')} className="absolute inset-0 bg-black/55 backdrop-blur-[6px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-title"
            data-testid="install-help"
            className="relative w-full max-w-[440px] rounded-t-[32px] bg-surface px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-6 shadow-lift sm:mx-4 sm:rounded-[32px] sm:p-7"
            initial={reduce ? { opacity: 0 } : { y: '100%' }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: '100%' }}
            transition={{ type: 'spring', damping: 34, stiffness: 380, mass: 0.9 }}
          >
            <div className="flex items-center gap-4">
              <img src="/brand/icon-192.png" width={56} height={56} alt="" className="h-14 w-14 rounded-[14px] ring-1 ring-white/15" />
              <div className="min-w-0 flex-1">
                <h2 id="install-title" className="text-[21px] font-bold leading-tight tracking-[-0.02em]">{t('install.title')}</h2>
                <p className="mt-1 text-[14px] leading-snug text-ink-3">{t('install.sub')}</p>
              </div>
              <button ref={closeBtn} type="button" onClick={onClose} className="press grid h-11 w-11 shrink-0 place-items-center self-start rounded-full bg-surface-2" aria-label={t('share.close')}>
                <X size={20} />
              </button>
            </div>
            <ol className="mt-5 grid gap-2.5">
              {([1, 2, 3] as const).map((n) => (
                <li key={n} className="flex items-center gap-3 rounded-[18px] bg-surface-2 px-4 py-3.5 text-[16px] font-semibold leading-snug">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-[14px] font-bold text-canvas" aria-hidden>{n}</span>
                  {t(`install.${on}${n}`)}
                </li>
              ))}
            </ol>
            <p className="mt-4 text-[13px] leading-snug text-ink-3">{t('install.have')}</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
  )
}
