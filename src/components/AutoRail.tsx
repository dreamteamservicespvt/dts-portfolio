import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { pad2 } from '../lib/format'

/**
 * Native snap scroller: swipe/arrows, 01 / N position, auto-advance while visible,
 * pauses on touch/hover/focus and resumes 2.5 s later, loops. Off with reduced motion.
 */
export function AutoRail({ children, itemClass, interval = 3800, label, auto = true }: { children: ReactNode; itemClass: string; interval?: number; label: string; auto?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const items = Children.toArray(children)
  const n = items.length
  const [idx, setIdx] = useState(0)
  const paused = useRef(false)
  const resumeAt = useRef(0)
  const visible = useRef(false)

  const step = useCallback(() => {
    const el = ref.current
    const first = el?.firstElementChild as HTMLElement | null
    if (!el || !first) return 0
    const gap = parseFloat(getComputedStyle(el).columnGap || '0') || 0
    return first.offsetWidth + gap
  }, [])

  const go = useCallback((i: number) => {
    const el = ref.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    const target = Math.min(Math.max(0, i * step()), max)
    el.scrollTo({ left: target, behavior: 'smooth' })
  }, [step])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onScroll = () => {
      const s = step()
      if (!s) return
      const atEnd = el.scrollLeft >= el.scrollWidth - el.clientWidth - 4
      setIdx(atEnd ? n - 1 : Math.round(el.scrollLeft / s))
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    const io = new IntersectionObserver(([e]) => (visible.current = e.isIntersecting), { threshold: 0.35 })
    io.observe(el)
    return () => {
      el.removeEventListener('scroll', onScroll)
      io.disconnect()
    }
  }, [n, step])

  useEffect(() => {
    if (!auto || n < 2) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setInterval(() => {
      const el = ref.current
      if (!el || !visible.current || paused.current || Date.now() < resumeAt.current || document.hidden) return
      const atEnd = el.scrollLeft >= el.scrollWidth - el.clientWidth - 4
      if (atEnd) el.scrollTo({ left: 0, behavior: 'smooth' })
      else go(Math.round(el.scrollLeft / (step() || 1)) + 1)
    }, interval)
    return () => window.clearInterval(id)
  }, [auto, n, interval, go, step])

  const hold = () => { paused.current = true }
  const release = () => {
    paused.current = false
    resumeAt.current = Date.now() + 2500
  }

  return (
    <div className="relative" role="region" aria-roledescription="carousel" aria-label={label}>
      <div
        ref={ref}
        className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-6 pt-2 sm:-mx-8 sm:scroll-px-8 sm:gap-6 sm:px-8"
        onPointerDown={hold}
        onPointerUp={release}
        onPointerCancel={release}
        onMouseEnter={hold}
        onMouseLeave={release}
        onFocusCapture={hold}
        onBlurCapture={release}
        onTouchStart={hold}
        onTouchEnd={release}
        tabIndex={-1}
      >
        {items.map((c, i) => (
          <div key={i} className={`shrink-0 snap-start ${itemClass}`} aria-roledescription="slide" aria-label={`${i + 1} / ${n}`}>
            {c}
          </div>
        ))}
      </div>
      {n > 1 && (
        <div className="mt-1 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-[15px] font-semibold tabular-nums text-ink-3" aria-live="polite">
            <span className="text-ink">{pad2(idx + 1)}</span>
            <span className="relative h-[3px] w-20 overflow-hidden rounded-full bg-[rgb(var(--line)/0.1)] sm:w-32">
              <span className="bg-grad absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out" style={{ width: `${((idx + 1) / n) * 100}%` }} />
            </span>
            <span>{pad2(n)}</span>
          </div>
          <div className="flex gap-2">
            <button type="button" className="press grid h-12 w-12 place-items-center rounded-full bg-surface hairline shadow-card disabled:opacity-40" aria-label="Previous" onClick={() => { release(); go(idx - 1) }} disabled={idx === 0}>
              <ChevronLeft size={22} />
            </button>
            <button type="button" className="press grid h-12 w-12 place-items-center rounded-full bg-surface hairline shadow-card disabled:opacity-40" aria-label="Next" onClick={() => { release(); go(idx + 1 >= n ? 0 : idx + 1) }}>
              <ChevronRight size={22} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
