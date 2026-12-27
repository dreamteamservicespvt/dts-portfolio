import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** Pop-ups live on <body>; the build-time render (no browser) writes them in place, so their text is in the HTML. */
export const portal = (node: ReactNode) => (typeof document === 'undefined' ? node : createPortal(node, document.body))
