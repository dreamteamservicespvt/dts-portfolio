import { ArrowLeft, ArrowUpLeft, Clock, Languages, PartyPopper, Search, Sparkles, Tag, X } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useLang } from '../i18n/lang'
import { forgetSearch, recentSearches, saveSearch, suggest, type Kind, type Suggestion, type Vocab } from '../lib/search'

export interface Popular {
  key: string
  label: string
  n: number
  run: () => void
}

/**
 * The videos search box (founder 2 Jan 2027, like Amazon / Flipkart): suggestions while typing, close spellings,
 * recent and popular searches when empty. Laptops: a panel under the box. Phones: the same box fills the screen, so the
 * keyboard never closes. Arrow keys + Enter, Esc or a tap outside closes it.
 */
export function VideoSearch({ value, onChange, vocab, popular, catName, onOpen, onDone }: { value: string; onChange: (q: string) => void; vocab: Vocab | null; popular: Popular[]; catName: (c: string) => string; onOpen?: (open: boolean) => void; onDone?: () => void }) {
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(-1)
  const [recent, setRecent] = useState<string[]>([])
  const box = useRef<HTMLFormElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const id = useId()
  const phone = () => window.matchMedia('(max-width: 1023px)').matches
  const [full, setFull] = useState(false)

  const list = useMemo(() => (value.trim() && vocab ? suggest(value, vocab) : []), [value, vocab])
  // one flat list for the arrow keys: recent searches, or the suggestions + "search for ..."
  type Row = { key: string; q: string; kind: Kind | 'recent' | 'search'; text: string; hint?: string; n?: number }
  const rows: Row[] = value.trim()
    ? [
        ...list.map((s: Suggestion) => ({ key: `${s.kind}|${s.value}|${s.q}`, q: s.q, kind: s.kind, text: s.q, hint: hintOf(s, t, catName), n: s.n || undefined })),
        { key: 'search', q: value.trim(), kind: 'search' as const, text: value.trim() },
      ]
    : recent.map((r) => ({ key: `recent|${r}`, q: r, kind: 'recent' as const, text: r }))

  const show = (o: boolean) => {
    setOpen(o)
    setFull(o && phone())
    onOpen?.(o)
    if (o) setRecent(recentSearches())
    setAt(-1)
  }
  const done = (q: string) => {
    onChange(q)
    saveSearch(q)
    show(false)
    input.current?.blur()
    onDone?.()
  }

  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => !full && !box.current?.contains(e.target as Node) && show(false)
    document.addEventListener('pointerdown', out)
    let prev = ''
    if (full) {
      prev = document.documentElement.style.overflow
      document.documentElement.style.overflow = 'hidden'
    }
    return () => {
      document.removeEventListener('pointerdown', out)
      if (full) document.documentElement.style.overflow = prev
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, full])
  useEffect(() => setAt(-1), [value])

  const key = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) return show(true)
      const n = rows.length
      if (n) setAt((i) => (e.key === 'ArrowDown' ? (i + 1) % n : (i - 1 + n) % n))
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault()
        show(false)
      } else if (value) onChange('')
    }
  }
  const panel = open && (rows.length > 0 || (!value.trim() && popular.length > 0))

  return (
    <>
      {full && <div aria-hidden className="h-11 flex-1" />}
      <form
        ref={box}
        role="search"
        action="/ads/videos"
        method="get"
        onSubmit={(e) => {
          e.preventDefault()
          const r = at >= 0 ? rows[at] : null
          done(r ? r.q : value.trim())
        }}
        className={full ? 'vs-full fixed inset-0 z-[90] flex flex-col bg-canvas' : 'relative flex min-h-[44px] flex-1 items-center'}
        data-testid="video-search-box"
      >
        <div className={full ? 'flex shrink-0 items-center gap-2 px-3 pb-2 pt-[calc(env(safe-area-inset-top)+10px)]' : 'relative flex flex-1 items-center'}>
          {full && (
            <button type="button" onClick={() => show(false)} aria-label={t('videos.close')} className="press grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink" data-testid="search-back">
              <ArrowLeft size={20} aria-hidden />
            </button>
          )}
          <div className="relative flex flex-1 items-center">
            <Search size={18} className="pointer-events-none absolute left-4 text-ink-3" aria-hidden />
            <input
              ref={input}
              type="search"
              name="q"
              value={value}
              onChange={(e) => {
                onChange(e.target.value)
                if (!open) show(true)
              }}
              onFocus={() => !open && show(true)}
              onClick={() => !open && show(true)}
              onKeyDown={key}
              placeholder={t('videos.search')}
              aria-label={t('videos.search')}
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={!!panel}
              aria-controls={`${id}-list`}
              aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="search"
              className="vs-input h-11 w-full rounded-full bg-surface pl-11 pr-11 text-[16px] shadow-card outline-none ring-1 ring-[rgb(var(--line)/0.08)] focus:ring-2 focus:ring-[rgb(var(--accent))]"
              data-testid="video-search"
            />
            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange('')
                  input.current?.focus()
                }}
                aria-label={t('videos.clear')}
                className="absolute right-1 grid h-9 w-9 place-items-center rounded-full text-ink-3 hover:bg-surface-2"
              >
                <X size={17} />
              </button>
            )}
          </div>
        </div>
        {panel && (
          <div
            className={
              full
                ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-[calc(env(safe-area-inset-bottom)+16px)] [-webkit-overflow-scrolling:touch]'
                : 'absolute left-0 top-[calc(100%+8px)] z-50 max-h-[min(70vh,560px)] w-[min(560px,calc(100vw-40px))] overflow-y-auto overscroll-contain rounded-[22px] bg-surface p-2 shadow-lift ring-1 ring-[rgb(var(--line)/0.1)]'
            }
            data-testid="search-panel"
          >
            {!value.trim() && recent.length > 0 && <p className="px-3 pb-1 pt-2 text-[12px] font-semibold uppercase tracking-[0.18em] text-ink-3">{t('videos.recent')}</p>}
            <ul id={`${id}-list`} role="listbox" aria-label={t('videos.search')}>
              {rows.map((r, i) => (
                <li key={r.key} id={`${id}-${i}`} role="option" aria-selected={i === at} className={`group flex items-center rounded-2xl ${i === at ? 'bg-surface-2' : 'hover:bg-surface-2'}`}>
                  <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => done(r.q)} className="flex min-h-[48px] min-w-0 flex-1 items-center gap-3 px-3 text-left" data-testid={`search-opt-${r.kind}`}>
                    <Icon kind={r.kind} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-semibold">
                        {r.kind === 'search' ? (
                          <>
                            {t('videos.searchFor')} <q>{r.text}</q>
                          </>
                        ) : (
                          <Mark text={r.text} q={value} />
                        )}
                      </span>
                      {r.hint && <span className="block truncate text-[13px] text-ink-3">{r.hint}</span>}
                    </span>
                    {r.n ? <span className="shrink-0 text-[13px] tabular-nums text-ink-3">{r.n.toLocaleString('en-IN')}</span> : null}
                  </button>
                  {r.kind === 'recent' ? (
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        forgetSearch(r.q)
                        setRecent(recentSearches())
                      }}
                      aria-label={`${t('videos.clear')}: ${r.q}`}
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-3 hover:text-ink"
                    >
                      <X size={16} aria-hidden />
                    </button>
                  ) : (
                    r.kind !== 'search' && (
                      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => onChange(`${r.q} `)} aria-label={`${t('videos.useWord')}: ${r.q}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-3 hover:text-ink">
                        <ArrowUpLeft size={17} aria-hidden />
                      </button>
                    )
                  )}
                </li>
              ))}
            </ul>
            {!value.trim() && popular.length > 0 && (
              <div className="px-3 pb-3 pt-3">
                <p className="pb-2 text-[12px] font-semibold uppercase tracking-[0.18em] text-ink-3">{t('videos.popular')}</p>
                <div className="flex flex-wrap gap-2">
                  {popular.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        p.run()
                        show(false)
                        input.current?.blur()
                      }}
                      className="chip min-h-[38px] bg-surface-2 !text-[14px] text-ink-2"
                      data-testid={`search-pop-${p.key}`}
                    >
                      {p.label} <span className="tabular-nums text-ink-3">{p.n.toLocaleString('en-IN')}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </form>
    </>
  )
}

function hintOf(s: Suggestion, t: ReturnType<typeof useLang>["t"], catName: (c: string) => string) {
  if (s.kind === 'cat') return t('videos.hintType')
  if (s.kind === 'fest') return t('videos.festivals')
  if (s.kind === 'lang') return t('videos.language')
  return s.cat ? `${t('videos.in')} ${catName(s.cat)}` : undefined
}

function Icon({ kind }: { kind: Kind | 'recent' | 'search' }) {
  const C = kind === 'recent' ? Clock : kind === 'search' ? Sparkles : kind === 'cat' ? Tag : kind === 'fest' ? PartyPopper : kind === 'lang' ? Languages : Search
  return (
    <span aria-hidden className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${kind === 'search' ? 'bg-grad text-white' : 'bg-surface-2 text-ink-2'}`}>
      <C size={16} />
    </span>
  )
}

/** The typed part plain, the rest bold, as on Amazon. */
function Mark({ text, q }: { text: string; q: string }) {
  const i = text.toLowerCase().indexOf(q.trim().toLowerCase())
  if (!q.trim() || i < 0) return <b className="font-semibold">{text}</b>
  const n = q.trim().length
  return (
    <>
      <b className="font-bold">{text.slice(0, i)}</b>
      <span className="font-normal">{text.slice(i, i + n)}</span>
      <b className="font-bold">{text.slice(i + n)}</b>
    </>
  )
}
