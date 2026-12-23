import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import { WhatsAppIcon } from '../lib/brandIcons'
import { waTo } from '../lib/site'
import { useLang } from '../i18n/lang'

const EASE = [0.23, 1, 0.32, 1] as const

export function Reveal({ children, delay = 0, y = 18, className, as = 'div' }: { children: ReactNode; delay?: number; y?: number; className?: string; as?: 'div' | 'li' | 'section' }) {
  const reduce = useReducedMotion()
  const Comp = motion[as]
  return (
    <Comp
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
      transition={{ duration: 0.6, ease: EASE, delay }}
    >
      {children}
    </Comp>
  )
}

export function SectionHead({ eyebrow, title, sub, align = 'left', action }: { eyebrow?: string; title: ReactNode; sub?: string; align?: 'left' | 'center'; action?: ReactNode }) {
  const center = align === 'center'
  return (
    <Reveal className={`mb-8 flex flex-col gap-3 sm:mb-12 ${center ? 'items-center text-center' : 'sm:flex-row sm:items-end sm:justify-between'}`}>
      <div className={center ? 'max-w-3xl' : 'max-w-2xl'}>
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h2 className="h-section text-balance">{title}</h2>
        {sub && <p className="lead mt-4 text-pretty">{sub}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </Reveal>
  )
}

export function WaButton({ text, label, className = '', size = 'md', 'data-testid': testId }: { text?: string; label?: string; className?: string; size?: 'md' | 'lg'; 'data-testid'?: string }) {
  const { t } = useLang()
  return (
    <a
      href={waTo(text)}
      target="_blank"
      rel="noopener noreferrer"
      className={`btn-wa ${size === 'lg' ? 'min-h-[60px] px-8 text-[18px]' : ''} ${className}`}
      data-testid={testId}
    >
      <WhatsAppIcon size={size === 'lg' ? 24 : 21} />
      <span className="whitespace-nowrap">{label ?? t('cta.whatsapp')}</span>
    </a>
  )
}

/** Big price with ₹ — numbers are the hero for non-readers */
export function Price({ value, className = '' }: { value: string; className?: string }) {
  return <span className={`font-bold tabular-nums tracking-[-0.03em] ${className}`}>{value}</span>
}

/** Scroll the element with this id into view and pulse it (deep links from shared URLs). */
export function useSpotlight(id: string | undefined, deps: unknown[] = []) {
  const done = useRef<string | null>(null)
  useEffect(() => {
    if (!id || done.current === id) return
    const tm = window.setTimeout(() => {
      const el = document.getElementById(id)
      if (!el) return
      done.current = id
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      // far below (e.g. /social/pro under the long pinned story): jump, don't crawl through screens of animation
      const far = Math.abs(el.getBoundingClientRect().top) > window.innerHeight * 2
      el.scrollIntoView({ behavior: reduce || far ? 'auto' : 'smooth', block: 'center' })
      el.classList.remove('spotlight')
      void el.offsetWidth
      el.classList.add('spotlight')
    }, 350)
    return () => window.clearTimeout(tm)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, ...deps])
}

export function IconBubble({ children, tone }: { children: ReactNode; tone: string }) {
  return (
    <span className="relative grid h-14 w-14 shrink-0 place-items-center rounded-[18px] text-white shadow-[0_8px_20px_-8px_rgb(0_0_0/0.35),inset_0_1px_0_rgb(255_255_255/0.25)]" style={{ background: tone }}>
      {children}
    </span>
  )
}
