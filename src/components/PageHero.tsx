import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { lookFor } from '../lib/services'
import { ShareButton, type ShareItem } from './Share'

export function PageHero({ service, title, sub, share, children }: { service?: string; title: string; sub?: string; share?: ShareItem; children?: ReactNode }) {
  const look = service ? lookFor(service) : null
  const Icon = look?.icon
  return (
    <section className="relative overflow-hidden pb-6 pt-8 sm:pb-10 sm:pt-16">
      {look && <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-40 -z-10 mx-auto h-[460px] max-w-[1000px] blur-3xl" style={{ background: `radial-gradient(45% 55% at 50% 45%, ${look.tint.replace(/0\.0\d\)/, '0.22)')}, transparent 70%)` }} />}
      <div className="container-x flex flex-col items-center text-center">
        {look && Icon && (
          <motion.span initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 26 }} className="grid h-[72px] w-[72px] place-items-center rounded-[22px] text-white shadow-[0_14px_30px_-12px_rgb(0_0_0/0.45),inset_0_1px_0_rgb(255_255_255/0.3)]" style={{ background: look.tone }}>
            <Icon size={36} aria-hidden />
          </motion.span>
        )}
        <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.04, ease: [0.23, 1, 0.32, 1] }} className="h-display mt-5 text-balance" style={{ fontSize: 'clamp(38px, 7vw, 80px)' }}>
          {title}
        </motion.h1>
        {sub && (
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }} className="lead mt-4 max-w-[40ch] text-pretty">
            {sub}
          </motion.p>
        )}
        {(share || children) && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.16 }} className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {children}
            {share && <ShareButton item={share} />}
          </motion.div>
        )}
      </div>
    </section>
  )
}
