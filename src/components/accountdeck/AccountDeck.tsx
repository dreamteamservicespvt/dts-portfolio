import '@fontsource-variable/outfit'
// static weights for the canvas cards: Safari/WebKit draws a variable font only in its thin default weight on canvas
import '@fontsource/outfit/400.css'
import '@fontsource/outfit/600.css'
import '@fontsource/outfit/700.css'
import '@fontsource-variable/jetbrains-mono'
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { Client, ClientSocial } from '../../data/types'
import { useLang } from '../../i18n/lang'
import { hasAsset, img, logoPath } from '../../lib/img'
import { socialShot, sortedSocial } from '../Clients'
import { ClientSheet, type SheetOrigin } from '../clientwheel/ClientSheet'
import '../clientwheel/clientwheel.css'
import { FONT, PALETTE, drawCard, handleOf, prepareLogo } from './cardArt'
import { DeckGL, type DeckMode } from './deckGL'
import './accountdeck.css'

/**
 * /social "Accounts we manage" (founder 23 Dec, reference reel instagram.com/share/EM6CWlqPt =
 * Dts ads/references/social_accounts_ref_EM6CWlqPt.mp4 "Carousel Animation V20"):
 * light stage, "1 Fold / 2 Dust" top left, mono count top right, WebGL deck of tall gradient cards.
 * Card = the account's Instagram (glyph, business type, big @handle, link). Tap the middle card = popup with
 * logo, name, the real profile screenshot (opens the profile), WhatsApp "I want the same" + Share.
 */
/** s = the account we run (a business with no account link yet gets a 'View our work' card) */
type Item = { c: Client; s?: ClientSocial; shot: string; p: (typeof PALETTE)[number] }
const tagOf = (it: Item) => (it.s ? handleOf(it.s) : it.c.name)

const BG: [number, number, number] = [0xee / 255, 0xeb / 255, 0xf6 / 255] // founder 23 Dec: same lavender as the page above (#eeebf6)

/** Load a client logo for the canvas: CORS-clean first (Cloudinary sends CORS), then the same-origin file, else null. */
/** Clients with no logo file: their logo cut from their own Instagram profile photo (deck only). */
const IG_LOGO = new Set(['mandira-by-manepally', 'sln-builders', 'ensustain', 'mee-developers', 'khansa-s-paradise-perfumes'])

function loadLogo(c: Client): Promise<HTMLImageElement | null> {
  const raw = c.logoUrl || logoPath(c.logo) || ''
  const own = raw && hasAsset(raw)
  if (!own && !IG_LOGO.has(c.slug)) return Promise.resolve(null)
  const tries = own ? [...new Set([img(raw, 360), raw.startsWith('/') ? raw : ''].filter(Boolean))] : [`/social/${c.slug}-logo.webp`]
  const one = (src: string) =>
    new Promise<HTMLImageElement | null>((res) => {
      const im = new Image()
      if (!src.startsWith('/')) im.crossOrigin = 'anonymous'
      im.decoding = 'async'
      im.onload = () => res(im)
      im.onerror = () => res(null)
      im.src = src
    })
  return tries.reduce<Promise<HTMLImageElement | null>>((acc, src) => acc.then((got) => got ?? one(src)), Promise.resolve(null))
}

export function AccountDeck({ clients }: { clients: Client[] }) {
  const { t, tr } = useLang()
  const items = useMemo<Item[]>(
    () =>
      clients
        .map((c, i): Item => {
          const s = sortedSocial(c)[0]
          return { c, s, shot: s ? socialShot(c, s, 'desktop') || socialShot(c, s, 'mobile') : '', p: PALETTE[i % PALETTE.length]! }
        }),
    [clients],
  )
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<DeckGL | null>(null)
  // founder 23 Dec: this deck is Fold only; the Dust look lives on 'Client reviews' (DustReveal)
  const mode: DeckMode = 'fold'
  const [idx, setIdx] = useState(0)
  const [ready, setReady] = useState(false)
  const [flat, setFlat] = useState<string[] | null>(null) // no WebGL: plain card pictures
  const [picked, setPicked] = useState<{ it: Item; origin: SheetOrigin } | null>(null)

  const open = useCallback(
    (i: number, r?: DOMRect) => {
      const it = items[i]
      if (!it) return
      const b = r ?? stage.current!.getBoundingClientRect()
      setPicked({ it, origin: { x: b.left + b.width / 2, y: b.top + b.height / 2, h: it.p.h, s: it.p.s } })
    },
    [items],
  )
  const openRef = useRef(open)
  openRef.current = open

  // build the card faces (after Outfit is loaded, so canvas text uses it), then the WebGL deck
  useEffect(() => {
    if (!items.length || !canvas.current) return
    let dead = false
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const fonts = document.fonts
      ? Promise.all(['400', '600', '700'].map((w) => document.fonts.load(`${w} 40px ${FONT}`))).catch(() => [])
      : Promise.resolve([])
    let io: IntersectionObserver | null = null
    let ro: ResizeObserver | null = null
    const onVis = () => engine.current?.setVisible(!document.hidden && inView)
    let inView = false
    const logos = Promise.all(items.map((it) => loadLogo(it.c)))
    void Promise.race([Promise.all([fonts, logos]), new Promise((r) => setTimeout(r, 4000))]).then(async () => {
      if (dead || !canvas.current) return
      // whatever logos arrived in time (a slow one shows initials)
      const got = await Promise.race([logos, Promise.resolve(items.map(() => null))])
      const arts = items.map((it, i) => {
        const cv = document.createElement('canvas')
        const im = got[i]
        drawCard(cv, it.p, it.s, it.c.kind || it.c.city || '', i, { name: it.c.name, logo: im ? prepareLogo(im) : null })
        return cv
      })
      if (!DeckGL.supported()) {
        setFlat(arts.map((a) => a.toDataURL('image/webp', 0.9)))
        return
      }
      try {
        engine.current = new DeckGL({
          canvas: canvas.current,
          arts,
          bg: BG,
          reduce,
          onIndex: (i) => setIdx(i),
          onOpen: (i, r) => openRef.current(i, r),
        })
      } catch (err) {
        console.warn('[AccountDeck] WebGL deck off, showing flat cards:', err)
        setFlat(arts.map((a) => a.toDataURL('image/webp', 0.9)))
        return
      }
      engine.current.setMode(mode)
      setReady(true)
      io = new IntersectionObserver(
        ([e]) => {
          inView = !!e?.isIntersecting
          onVis()
        },
        { rootMargin: '120px 0px' },
      )
      io.observe(stage.current!)
      ro = new ResizeObserver(() => engine.current?.resize())
      ro.observe(canvas.current)
      document.addEventListener('visibilitychange', onVis)
    })
    return () => {
      dead = true
      io?.disconnect()
      ro?.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      engine.current?.destroy()
      engine.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items])

  useEffect(() => engine.current?.setPaused(!!picked), [picked])

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return
    const g = engine.current
    if (!g) return
    if (e.key === 'ArrowRight') g.go(1)
    else if (e.key === 'ArrowLeft') g.go(-1)
    else if (e.key === 'Enter' || e.key === ' ') open(g.index, g.middleRect())
    else return
    e.preventDefault()
  }

  if (!items.length) return null
  const cur = items[idx] ?? items[0]!
  const close = () => setPicked(null)

  return (
    <div className="ad-wrap" data-testid="account-deck">
      <div className="ad-stage" ref={stage}>
        <p className="ad-meta" aria-hidden>
          {t('deck.meta').replace('{n}', String(items.length))}
        </p>

        {flat ? (
          <ul className="ad-flat no-scrollbar">
            {flat.map((src, i) => (
              <li key={items[i]!.c.slug}>
                <button type="button" onClick={(e) => open(i, e.currentTarget.getBoundingClientRect())} data-testid="social-account" aria-label={`${items[i]!.c.name}, ${tagOf(items[i]!)}`}>
                  <img src={src} alt="" width={300} height={400} draggable={false} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div
            className={`ad-gl ${ready ? 'is-ready' : ''}`}
            tabIndex={0}
            role="region"
            aria-roledescription="carousel"
            aria-label={t('deck.label')}
            onKeyDown={onKey}
            data-testid="social-account"
          >
            <canvas ref={canvas} className="ad-canvas" aria-hidden />
          </div>
        )}

        <p className="ad-hint" aria-hidden>
          {t('deck.hint')}
        </p>
        <p className="sr-only" aria-live="polite">
          {t('deck.now')
            .replace('{i}', String(idx + 1))
            .replace('{n}', String(items.length))
            .replace('{name}', tr(cur.c, 'name'))
            .replace('{handle}', tagOf(cur))}
        </p>
      </div>
      <ClientSheet
        client={picked?.it.c ?? null}
        origin={picked?.origin ?? null}
        onClose={close}
        social={picked?.it.s ? { platform: picked.it.s.platform, url: picked.it.s.url, handle: handleOf(picked.it.s), shot: picked.it.shot } : undefined}
      />
    </div>
  )
}
