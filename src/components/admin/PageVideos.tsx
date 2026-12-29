import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import reel from '../../data/ad-carousel.json'
import films from '../../data/cinematic.json'
import clientVideos from '../../data/client-videos.json'
import { bundled } from '../../data/content'
import { errText, hiddenPageVideos, setPageVideo } from './api'

interface V {
  id: string
  name: string
  note: string
  pic: string
  link: string
}
const drive = (id: string) => ({ pic: `https://drive.google.com/thumbnail?id=${id}&sz=w200`, link: `https://drive.google.com/file/d/${id}/view` })
const clientName = (slug: string) => bundled.clients.find((c) => c.slug === slug || c.aliases?.includes(slug))?.name ?? slug

/** `min`: the page's design needs at least this many (the social page's ring has 8 cards, the theatre needs a film). */
const GROUPS: { key: string; title: string; where: string; min: number; list: V[] }[] = [
  { key: 'reel', title: 'Home page ad reel', where: 'Home, Social media page', min: 8, list: reel.map((a) => ({ id: a.id, name: a.name, note: a.kind, pic: a.poster, link: drive(a.id).link })) },
  { key: 'films', title: 'Cinematic films', where: 'Cinematic page', min: 1, list: films.map((f) => ({ id: f.id, name: f.title, note: f.by, pic: `https://i.ytimg.com/vi/${f.id}/mqdefault.jpg`, link: `https://www.youtube.com/watch?v=${f.id}` })) },
  { key: 'clients', title: 'Client videos', where: 'Clients page, Play button', min: 0, list: Object.entries(clientVideos.videos as Record<string, string[]>).flatMap(([slug, ids]) => ids.map((id, i) => ({ id, name: clientName(slug), note: `Video ${i + 1}`, ...drive(id) }))) },
]
export const PAGE_VIDEO_IDS = new Set(GROUPS.flatMap((g) => g.list.map((v) => v.id)))

export function PageVideos() {
  const [hidden, setHidden] = useState<string[] | null>(null)
  const [saving, setSaving] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => {
    hiddenPageVideos().then(setHidden, (e) => setErr(errText(e)))
  }, [])
  const flip = async (id: string, hide: boolean) => {
    setSaving(id)
    setErr('')
    try {
      const tight = GROUPS.find((g) => hide && g.list.some((v) => v.id === id) && g.list.filter((v) => !hidden!.includes(v.id)).length <= g.min)
      if (tight) throw new Error(`${tight.title} lo kaneesam ${tight.min} ${tight.min === 1 ? 'video' : 'videos'} undali. Mundu inkokati Show cheyyandi.`)
      await setPageVideo(id, hide)
      setHidden((h) => (hide ? [...h!, id] : h!.filter((x) => x !== id)))
    } catch (e) {
      setErr(errText(e))
    } finally {
      setSaving('')
    }
  }
  return (
    <section className="mt-6 grid gap-7">
      <p className="text-[15px] text-ink-2">Pages lo design tho paatu unna videos. Hide chesthe aa page lo kanipinchadu, file delete avvadu.</p>
      {err && (
        <p className="sticky top-3 z-10 rounded-2xl bg-red-600 px-4 py-3 text-[15px] text-white" role="alert">
          {err}
        </p>
      )}
      {GROUPS.map((g) => (
        <div key={g.key} data-testid={`page-${g.key}`}>
          <h2 className="text-[20px] font-bold">
            {g.title} <span className="text-ink-3">({g.list.length})</span>
          </h2>
          <p className="text-[14px] text-ink-3">{g.where}</p>
          <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2 md:grid-cols-2">
            {g.list.map((v) => (
              <VideoCard key={v.id + v.name} {...v} hidden={!!hidden?.includes(v.id)} busy={saving === v.id} lock={!hidden || !!saving} onFlip={(h) => flip(v.id, h)} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

export function VideoCard({ name, note, pic, link, hidden, busy, lock, onFlip }: V & { hidden: boolean; busy: boolean; lock: boolean; onFlip: (hide: boolean) => void }) {
  return (
    <li className="card flex items-center gap-3 p-3" data-testid="video-card">
      <a href={link} target="_blank" rel="noreferrer" className={`block h-[84px] w-[60px] shrink-0 overflow-hidden rounded-[12px] bg-surface-2 ${hidden ? 'opacity-40' : ''}`} aria-label={`Open ${name}`}>
        <img src={pic} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} className="h-full w-full object-cover" />
      </a>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[16px] font-semibold">{name}</p>
        <p className="line-clamp-2 text-[13px] text-ink-3">{note}</p>
        {hidden && <p className="text-[13px] font-semibold text-red-600">Website lo ledu</p>}
      </div>
      <button type="button" className="btn-ghost min-h-[44px] shrink-0 px-4 text-[15px]" disabled={lock} onClick={() => onFlip(!hidden)}>
        {busy ? <Loader2 size={17} className="animate-spin" /> : hidden ? <Eye size={17} /> : <EyeOff size={17} />} {hidden ? 'Show' : 'Hide'}
      </button>
    </li>
  )
}
