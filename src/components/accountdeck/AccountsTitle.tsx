import '@fontsource/graduate'
import '@fontsource/yellowtail'
// static Oswald: WebKit draws the variable one too thin (founder's iPhone)
import '@fontsource/oswald/500.css'
import '@fontsource/oswald/600.css'
import { Reveal } from '../ui'
import './accountdeck.css'

const Star = ({ side }: { side: 'l' | 'r' }) => (
  <svg className={`vs-star vs-star--${side}`} viewBox="0 0 24 24" aria-hidden>
    <path d="M12 1.5l3.1 6.9 7.4.7-5.6 5 1.6 7.4L12 17.7 5.5 21.5l1.6-7.4-5.6-5 7.4-.7z" />
  </svg>
)

/**
 * /social 'Accounts we manage' = varsity lockup (founder 23 Dec late, his 'VARSITY Athletic Club' image):
 * first word in collegiate block (white, ink outline, 3D drop), the rest in a sports script laid over it,
 * stars either side, tagline = black label boxes (like 'EST. | 1983'). Colours = ours (violet + ink on lavender).
 */
export function AccountsTitle({ id, title, sub }: { id: string; title: string; sub: string }) {
  const cut = title.indexOf(' ')
  const block = cut > 0 ? title.slice(0, cut) : title
  const script = cut > 0 ? title.slice(cut + 1) : ''
  const tags = sub.split(/\.\s+/).map((s) => s.replace(/\.$/, '').trim()).filter(Boolean)
  return (
    <Reveal className="vs-head">
      <h2 id={id} className="vs-lock">
        <Star side="l" />
        <Star side="r" />
        <span className="vs-blk">{block}</span>{' '}
        {script && <span className="vs-scr">{script}</span>}
      </h2>
      <p className="vs-tags">
        {tags.map((s) => <span key={s}>{s}</span>)}
      </p>
    </Reveal>
  )
}
