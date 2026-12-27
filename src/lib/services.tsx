import { Clapperboard, Gift, UsersRound, LayoutDashboard, Megaphone, MonitorSmartphone, Palette, type LucideIcon } from 'lucide-react'

export interface ServiceLook {
  icon: LucideIcon
  tone: string
  tint: string
  to: string
}

export const SERVICE_LOOK: Record<string, ServiceLook> = {
  ads: { icon: Clapperboard, tone: 'linear-gradient(140deg,#ff7a45 0%,#ff2d6f 100%)', tint: 'rgb(255 64 110 / 0.08)', to: '/ads' },
  websites: { icon: MonitorSmartphone, tone: 'linear-gradient(140deg,#3a72f5 0%,#12b5d0 100%)', tint: 'rgb(58 114 245 / 0.08)', to: '/websites' },
  software: { icon: LayoutDashboard, tone: 'linear-gradient(140deg,#8b5cf6 0%,#4f5bff 100%)', tint: 'rgb(110 90 250 / 0.08)', to: '/software' },
  social: { icon: Megaphone, tone: 'linear-gradient(140deg,#f43f8e 0%,#a43cf0 100%)', tint: 'rgb(220 60 170 / 0.08)', to: '/social' },
  offers: { icon: Gift, tone: 'linear-gradient(140deg,#22c55e 0%,#0ea5a4 100%)', tint: 'rgb(34 197 94 / 0.09)', to: '/ads#offers' },
  clients: { icon: UsersRound, tone: 'linear-gradient(140deg,#0ea5e9 0%,#6366f1 100%)', tint: 'rgb(56 120 240 / 0.08)', to: '/clients' },
  design: { icon: Palette, tone: 'linear-gradient(140deg,#ffb020 0%,#ff6a1a 100%)', tint: 'rgb(255 140 30 / 0.09)', to: '/design' },
}

export const lookFor = (id: string): ServiceLook => SERVICE_LOOK[id] ?? SERVICE_LOOK.websites
