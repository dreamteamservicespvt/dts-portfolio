/** The six cards of the /software deck: real screens of our two apps (public/software/cards, 780x1040 + a 400w copy). */
export interface Screen {
  id: string
  /** software slug in the content (school | gym) */
  slug: string
  en: string
  te: string
  /** own image (a software with no cards yet uses its phone screenshot) */
  img?: string
}
export const SCREENS: Screen[] = [
  { id: 'school-1', slug: 'school', en: 'Attendance', te: 'హాజరు' },
  { id: 'school-2', slug: 'school', en: 'Fees', te: 'ఫీజులు' },
  { id: 'school-3', slug: 'school', en: 'Report cards', te: 'రిపోర్ట్ కార్డులు' },
  { id: 'gym-1', slug: 'gym', en: 'Members', te: 'సభ్యులు' },
  { id: 'gym-2', slug: 'gym', en: 'GST bills', te: 'GST బిల్లులు' },
  { id: 'gym-3', slug: 'gym', en: 'Fingerprint attendance', te: 'ఫింగర్‌ప్రింట్ హాజరు' },
]
export const cardSrc = (s: Screen) => s.img ?? `/software/cards/${s.id}.webp`
export const cardSrcSet = (s: Screen) => `/software/cards/${s.id}-400.webp 400w, /software/cards/${s.id}.webp 780w`
