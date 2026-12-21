import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Check, Copy, Share2, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLang } from '../i18n/lang'
import { WhatsAppIcon } from '../lib/brandIcons'
import { absUrl, PHONE_DISPLAY, waShare } from '../lib/site'

export interface ShareItem {
  /** deep-link path, e.g. /ads/30-sec */
  path: string
  /** item name as shown to the customer */
  title: string
  /** formatted price line, e.g. "₹999" or "₹14,999 / month" */
  price?: string
}

/** Text sent on WhatsApp: Telugu + English line, item name, price, exact deep link. */
export function shareText(item: ShareItem) {
  const url = absUrl(item.path)
  const head = `${item.title}${item.price ? ` – ${item.price}` : ''}`
  return `${head}\nఈ లింక్ ఓపెన్ చేసి చూడండి / Please have a look:\n${url}\n\nDream Team Services, Kakinada · WhatsApp ${PHONE_DISPLAY}`
}

export function useShare() {
  const [open, setOpen] = useState<ShareItem | null>(null)
  const share = useCallback(async (item: ShareItem) => {
    const coarse = window.matchMedia('(pointer: coarse)').matches
    if (coarse && typeof navigator.share === 'function') {
      try {
        const url = absUrl(item.path)
        await navigator.share({ title: item.title, text: shareText(item).replace(url, '').replace(/\n{3,}/g, '\n\n').trim(), url })
        return
      } catch (e) {
        if ((e as DOMException)?.name === 'AbortError') return
      }
    }
    setOpen(item)
  }, [])
  return { open, share, close: () => setOpen(null) }
}

type Variant = 'pill' | 'icon' | 'solid' | 'chip'

export function ShareButton({ item, variant = 'pill', className = '', label }: { item: ShareItem; variant?: Variant; className?: string; label?: string }) {
  const { t } = useLang()
  const { open, share, close } = useShare()
  const [used, setUsed] = useState(false)
  useEffect(() => {
    if (open) setUsed(true)
  }, [open])
  const text = label ?? t('cta.share')
  const base =
    variant === 'icon'
      ? 'grid h-12 w-12 place-items-center rounded-full bg-surface-2 text-ink hover:bg-[rgb(var(--line)/0.09)]'
      : variant === 'solid'
        ? 'btn bg-accent text-white shadow-glow'
        : variant === 'chip'
          ? 'chip bg-surface-2 text-ink hover:bg-[rgb(var(--line)/0.09)]'
          : 'btn-ghost'
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          void share(item)
        }}
        className={`press ${base} ${className}`}
        aria-label={variant === 'icon' ? `${text}: ${item.title}` : undefined}
        data-share={item.path}
      >
        <Share2 size={variant === 'icon' ? 20 : 19} strokeWidth={2.2} aria-hidden />
        {variant !== 'icon' && <span>{text}</span>}
      </button>
      {(used || open) && <ShareSheet item={open} onClose={close} />}
    </>
  )
}

export function ShareSheet({ item, onClose }: { item: ShareItem | null; onClose: () => void }) {
  const { t } = useLang()
  const reduce = useReducedMotion()
  const [qr, setQr] = useState('')
  const [copied, setCopied] = useState(false)
  const first = useRef<HTMLAnchorElement>(null)
  const url = item ? absUrl(item.path) : ''

  useEffect(() => {
    if (!item) return
    setCopied(false)
    let alive = true
    const dark = document.documentElement.classList.contains('dark')
    import('qrcode').then((Q) =>
      Q.toDataURL(url, { margin: 1, width: 360, errorCorrectionLevel: 'M', color: { dark: dark ? '#f5f5f7' : '#1d1d1f', light: '#00000000' } }).then((d) => alive && setQr(d)),
    )
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const tm = window.setTimeout(() => first.current?.focus(), 60)
    return () => {
      alive = false
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
      window.clearTimeout(tm)
    }
  }, [item, url, onClose])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = url
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return createPortal(
    <AnimatePresence>
      {item && (
        <motion.div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center" initial={{ opacity: 1 }} exit={{ opacity: 1 }}>
          <motion.button
            type="button"
            aria-label={t('share.close')}
            className="absolute inset-0 bg-black/45 backdrop-blur-[6px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-title"
            className="relative w-full max-w-[440px] rounded-t-[32px] bg-surface px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 shadow-lift sm:mx-4 sm:rounded-[32px] sm:p-7"
            initial={reduce ? { opacity: 0 } : { y: '100%' }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: '100%' }}
            transition={{ type: 'spring', damping: 34, stiffness: 380, mass: 0.9 }}
            drag={reduce ? false : 'y'}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 600) onClose()
            }}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[rgb(var(--line)/0.18)] sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-ink-3">{t('share.sub')}</p>
                <h2 id="share-title" className="mt-1 text-[22px] font-bold leading-tight tracking-[-0.02em]">
                  {item.title}
                </h2>
                {item.price && <p className="mt-1 text-[20px] font-bold tabular-nums text-accent-ink">{item.price}</p>}
              </div>
              <button type="button" onClick={onClose} className="press grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface-2" aria-label={t('share.close')}>
                <X size={20} />
              </button>
            </div>

            <div className="mt-5 grid gap-3">
              <a ref={first} href={waShare(shareText(item))} target="_blank" rel="noopener noreferrer" className="btn-wa min-h-[58px] w-full text-[18px]" data-testid="share-wa">
                <WhatsAppIcon size={24} />
                {t('share.wa')}
              </a>
              <button type="button" onClick={copy} className="btn-ghost min-h-[56px] w-full" data-testid="share-copy">
                {copied ? <Check size={20} className="text-wa" /> : <Copy size={20} />}
                <span aria-live="polite">{copied ? t('share.copied') : t('share.copy')}</span>
              </button>
            </div>

            <div className="mt-5 flex items-center gap-4 rounded-[22px] bg-surface-2 p-4">
              <div className="grid h-[112px] w-[112px] shrink-0 place-items-center rounded-2xl bg-surface p-2 hairline">
                {qr ? <img src={qr} width={96} height={96} alt={`QR: ${url}`} className="h-24 w-24" /> : <div className="h-24 w-24 animate-pulse rounded-xl bg-surface-2" />}
              </div>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold">{t('share.qr')}</p>
                <p className="mt-1 break-all text-[13px] leading-snug text-ink-3" data-testid="share-url">
                  {url}
                </p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
