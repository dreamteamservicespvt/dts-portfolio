import type { PointerEvent, ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { WhatsAppIcon } from '../../lib/brandIcons'
import { waTo } from '../../lib/site'

type Props = { children: ReactNode; 'data-testid'?: string } & ({ wa: string; href?: never } | { href: string; wa?: never })

/** a button with a round knob: its colour spreads from the point you touch (or where the mouse comes in) and fills the button */
export default function CineButton({ children, wa, href, 'data-testid': testId }: Props) {
  const spot = (e: PointerEvent<HTMLAnchorElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
  }
  const out = wa !== undefined
  return (
    <a
      href={out ? waTo(wa) : href}
      {...(out ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={`ci-btn ${out ? 'is-wa' : ''}`}
      onPointerEnter={spot}
      onPointerDown={spot}
      onPointerLeave={spot}
      data-testid={testId}
    >
      <span>{children}</span>
      <i aria-hidden>{out ? <WhatsAppIcon size={26} /> : <ArrowRight size={22} strokeWidth={2.4} />}</i>
    </a>
  )
}
