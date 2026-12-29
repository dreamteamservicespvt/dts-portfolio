export type Lang = 'en' | 'te'

interface Base {
  order: number
  active: boolean
}

export interface Company {
  name: string
  tagline: string
  tagline_te?: string
  whatsapp: string
  phoneDisplay: string
  city: string
  city_te?: string
  website: string
  social: { instagram?: string; facebook?: string; youtube?: string; linkedin?: string }
  trustLine: string[]
  trustLine_te?: string[]
  adBulkOffer: string
  adBulkOffer_te?: string
  websiteSectors: Sector[]
}

export interface Sector {
  id: string
  name: string
  name_te?: string
}

export interface Service extends Base {
  id: string
  name: string
  name_te?: string
  short: string
  short_te?: string
  blurb: string
  blurb_te?: string
  fromPrice: number | null
}

export interface AdPackage extends Base {
  id: string
  duration: string
  duration_te?: string
  promotional: number
  cinematic: number
  popular?: boolean
}

export interface AdSample extends Base {
  id: string
  title: string
  title_te?: string
  /** YouTube link, Cloudinary video URL or any mp4 URL */
  videoUrl: string
  packageId?: string
  style?: 'promotional' | 'cinematic'
  client?: string
}

export interface Website extends Base {
  slug: string
  name: string
  sector: string
  kind: string
  kind_te?: string
  url: string
  logo: string | null
  /** optional Cloudinary URL / public id overrides set from /admin */
  logoUrl?: string
  /** 'dark' = logo is light-coloured, show it on a dark tile */
  logoTile?: 'dark' | 'light'
  /** desktop shot has an overlay; lead with the phone shot */
  preferMobile?: boolean
  shotDesktop?: string
  shotMobile?: string
  desc: string
  desc_te?: string
}

export interface Software extends Base {
  slug: string
  name: string
  name_te?: string
  url: string
  shot: string
  shotUrl?: string
  desc: string
  desc_te?: string
  features: string[]
  features_te?: string[]
}

export interface SocialPackage extends Base {
  id: string
  name: string
  name_te?: string
  price: number
  best?: boolean
  badge?: string
  badge_te?: string
  items: string[]
  items_te?: string[]
}

export type ServiceId = 'ads' | 'websites' | 'software' | 'social' | 'design'
export type SocialPlatform = 'instagram' | 'facebook' | 'youtube'

export interface ClientSocial {
  platform: SocialPlatform
  url: string
  /** shown under the platform name, e.g. @jeminitiffins */
  handle?: string
  /** optional Cloudinary URLs set from /admin; otherwise /social/<slug>-<ig|fb|yt>-<desktop|mobile>.webp */
  shotDesktop?: string
  shotMobile?: string
}

export interface Testimonial {
  id: string
  title: string
  title_te?: string
  /** Cloudinary mp4 (or any mp4) */
  videoUrl: string
  poster?: string
  person?: string
  role?: string
  role_te?: string
  lang?: string
}

/** One profile per client business: everything we did for them. */
export interface Client extends Base {
  slug: string
  name: string
  name_te?: string
  kind?: string
  kind_te?: string
  city?: string
  city_te?: string
  logo?: string | null
  logoUrl?: string
  logoTile?: 'dark' | 'light'
  services: ServiceId[]
  /** website slugs (Content.websites) */
  websites: string[]
  /** software slugs (Content.software) */
  software: string[]
  social: ClientSocial[]
  testimonials: Testimonial[]
  /** Order in "Accounts we manage" (1 = strongest account), from assets-raw/social/meta.json. */
  socialRank?: number
  /** other slugs this client is known by (old links, screenshot file names) */
  aliases?: string[]
}

export interface DesignItem extends Base {
  id: string
  name: string
  name_te?: string
  price: number
  unit?: string
  unit_te?: string
}

export interface Combo extends Base {
  id: string
  name: string
  name_te?: string
  items: string
  items_te?: string
  was: number
  now: number
}

export interface Content {
  company: Company
  services: Service[]
  adPackages: AdPackage[]
  adSamples: AdSample[]
  websites: Website[]
  software: Software[]
  socialPackages: SocialPackage[]
  clients: Client[]
  designItems: DesignItem[]
  combos: Combo[]
  /** ids of page videos hidden in /admin (src/lib/pageVideos.ts) */
  hiddenVideos?: string[]
}
