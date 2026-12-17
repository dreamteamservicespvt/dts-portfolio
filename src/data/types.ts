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

export interface SmmClient extends Base {
  id: string
  name: string
  instagram?: string
  facebook?: string
  logoUrl?: string
  shotUrl?: string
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
  smmClients: SmmClient[]
  designItems: DesignItem[]
  combos: Combo[]
}
