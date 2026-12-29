import { useEffect, useState } from 'react'
import reel from '../../data/ad-carousel.json'
import films from '../../data/cinematic.json'
import clientVideos from '../../data/client-videos.json'
import { bundled } from '../../data/content'
import { errText, hiddenPageVideos, setPageVideo } from './api'
import { Count, Toast, VideoCard, type V } from './parts'

const drive = (id: string) => ({ pic: `https://drive.google.com/thumbnail?id=${id}&sz=w400`, link: `https://drive.google.com/file/d/${id}/view` })
const clientName = (slug: string) => bundled.clients.find((c) => c.slug === slug || c.aliases?.includes(slug))?.name ?? slug

/** `min`: the page's design needs at least this many (the social page's ring has 8 cards, the theatre needs a film). */
const GROUPS: { key: string; title: string; where: string; min: number; list: V[] }[] = [
  { key: 'reel', title: 'Home page ad reel', where: 'Home, Social media page', min: 8, list: reel.map((a) => ({ id: a.id, name: a.name, note: a.kind, pic: a.poster, link: drive(a.id).link })) },
  { key: 'films', title: 'Cinematic films', where: 'Cinematic page', min: 1, list: films.map((f) => ({ id: f.id, name: f.title, note: f.by, pic: `https://i.ytimg.com/vi/${f.id}/hqdefault.jpg`, link: `https://www.youtube.com/watch?v=${f.id}` })) },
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
    <section className="grid gap-12">
      <Toast text={err} bad />
      {GROUPS.map((g) => (
        <div key={g.key} data-testid={`page-${g.key}`}>
          <h2 className="flex items-baseline gap-3 text-[26px] font-semibold tracking-[-0.03em] sm:text-[32px]">
            {g.title} <Count value={g.list.length} className="text-[17px] text-ink-3" />
          </h2>
          <p className="text-[15px] text-ink-3">{g.where}</p>
          <ul className={`adm-posters mt-5 ${g.key === 'films' ? 'is-wide' : ''}`}>
            {g.list.map((v, i) => (
              <VideoCard key={v.id + v.name} {...v} i={i} wide={g.key === 'films'} hidden={!!hidden?.includes(v.id)} busy={saving === v.id} lock={!hidden || !!saving} onFlip={(h) => flip(v.id, h)} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

