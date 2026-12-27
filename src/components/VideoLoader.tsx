import { useEffect, useRef, useState } from 'react'

/**
 * Cover shown while the Drive player loads: the video's own thumbnail, a thin ring with a number, and a thin line.
 * Drive reports no real progress, so the number eases towards 94 and only reaches 100 when the player is `ready`.
 */
export function VideoLoader({ thumbnail, ready, label }: { thumbnail?: string; ready: boolean; label: string }) {
  const [n, setN] = useState(0)
  const [gone, setGone] = useState(false)
  const at = useRef(0)
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(64, now - last) / 1000
      last = now
      at.current += ((ready ? 100 : 94) - at.current) * (1 - Math.exp(-dt * (ready ? 9 : 0.55)))
      if (ready && at.current > 99.4) {
        setN(100)
        return
      }
      setN(Math.floor(at.current))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    const hide = ready ? window.setTimeout(() => setGone(true), 1100) : 0
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(hide)
    }
  }, [ready])
  if (gone) return null
  const C = 2 * Math.PI * 46
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={n}
      className="pointer-events-none absolute inset-0 z-10 grid place-items-center overflow-hidden bg-[#0b0b0d] text-white transition-opacity duration-300"
      style={{ opacity: ready && n >= 100 ? 0 : 1 }}
      data-testid="video-loader"
    >
      {thumbnail && <img src={thumbnail} alt="" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-45 blur-lg" />}
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative grid h-[104px] w-[104px] place-items-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r="46" fill="none" stroke="rgb(255 255 255 / 0.16)" strokeWidth="1.5" />
          <circle cx="50" cy="50" r="46" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - n / 100)} />
        </svg>
        <span className="text-[30px] font-semibold tabular-nums leading-none tracking-tight">{n}</span>
      </div>
      <div className="absolute inset-x-6 bottom-6 h-[2px] overflow-hidden rounded-full bg-white/15">
        <div className="h-full origin-left rounded-full bg-white" style={{ transform: `scaleX(${n / 100})` }} />
      </div>
    </div>
  )
}
