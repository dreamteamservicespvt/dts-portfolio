import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { monthOf, noon, stepMonth, type Period } from './osTrack'

const words = (day: string, o: Intl.DateTimeFormatOptions) => new Date(noon(day)).toLocaleDateString('en-IN', { ...o, timeZone: 'Asia/Kolkata' })

/** One calendar for a day or a range: the first tap shows that day at once, the second tap makes it a range. */
export function RangeCalendar({ value, start, min, max, onChange, onClose }: { value: Period | null; start: string; min: string; max: string; onChange: (p: Period) => void; onClose: () => void }) {
  const [month, setMonth] = useState(start)
  const [first, setFirst] = useState('') // the first day is chosen, the last one is not
  const box = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    box.current?.focus()
    const out = (e: PointerEvent) => !box.current?.parentElement?.contains(e.target as Node) && close.current()
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    document.addEventListener('pointerdown', out)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', out)
      document.removeEventListener('keydown', key)
    }
  }, [])
  const tap = (d: string) => {
    onChange(!first ? { from: d, to: d } : d < first ? { from: d, to: first } : { from: first, to: d })
    if (first) onClose()
    else setFirst(d)
  }
  const { from, to } = monthOf(month)
  const days = Array.from({ length: Number(to.slice(8)) }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)
  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-label="Pick dates" className="adm-cal" data-testid="os-calendar">
      <div className="flex items-center justify-between">
        <button type="button" className="adm-step" aria-label="Earlier month" disabled={month <= min.slice(0, 7)} onClick={() => setMonth(stepMonth(month, -1))}>
          <ChevronLeft size={20} />
        </button>
        <span className="text-[16px] font-semibold" aria-live="polite">{words(from, { month: 'long', year: 'numeric' })}</span>
        <button type="button" className="adm-step" aria-label="Later month" disabled={month >= max.slice(0, 7)} onClick={() => setMonth(stepMonth(month, 1))}>
          <ChevronRight size={20} />
        </button>
      </div>
      <div className="adm-cal-days">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <span key={i} className="grid h-8 place-items-center text-[13px] text-ink-3" aria-hidden>{d}</span>
        ))}
        {days.map((d, i) => (
          <button
            key={d}
            type="button"
            style={i ? undefined : { gridColumnStart: new Date(`${d}T00:00:00Z`).getUTCDay() + 1 }}
            disabled={d < min || d > max}
            aria-label={words(d, { day: 'numeric', month: 'long', year: 'numeric' })}
            aria-pressed={!!value && d >= value.from && d <= value.to}
            className={value && (d === value.from || d === value.to) ? 'is-end' : ''}
            onClick={() => tap(d)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <p className="px-2 pb-1 pt-2 text-[14px] text-ink-3" role="status">{first ? 'Now tap the last day.' : 'Tap the first day, then the last day.'}</p>
    </div>
  )
}
