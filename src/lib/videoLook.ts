// Colours and short names for the ad-video hero (/ads/videos).
// The reference reel (Banana Bliss product switcher) paints the page in the product's pastel; the founder
// (23 Dec 2026) wants no light colours there, so every category gets a deep "premium" colour instead.
// Unknown slugs fall back to a colour picked by hash: a new category never breaks the page.

const BG: Record<string, string> = {
  'food-restaurant': '#6e1b2a', // oxblood
  education: '#1f2d6b', // royal blue
  'real-estate-construction': '#1b4a3a', // deep emerald
  'home-interiors-hardware': '#5c3a1a', // walnut
  'clothing-textiles': '#4b1c4f', // plum
  automobile: '#1c2838', // gunmetal
  'hospital-health': '#0f4a5c', // deep teal
  'solar-water-industrial': '#7a4a0c', // amber
  'events-catering': '#6b1c4c', // wine magenta
  'retail-gifts-crackers': '#8a2c10', // burnt orange
  'agriculture-dairy-aqua': '#3a5a1a', // moss
  'electronics-mobiles': '#2a2468', // indigo
  'software-business-services': '#15213e', // midnight
  travel: '#0e3f68', // ocean
  jewellery: '#6e4a0e', // bronze gold
  'beauty-salon': '#7a2a4a', // rose wine
  'insurance-finance': '#144236', // bottle green
  'temple-devotional': '#8a4a08', // saffron
  'gym-fitness': '#4a1a1c', // dark red
  'home-services-cleaning': '#163e4c', // petrol
  'dts-own-promos': '#3a1f70', // royal violet
  hostel: '#4a2a3e', // mauve
  'marriage-matrimony': '#5e1242', // magenta wine
}
const FALLBACK = ['#1f2d6b', '#1b4a3a', '#6e1b2a', '#5c3a1a', '#4b1c4f', '#0f4a5c']

/** Short category names (en, te) for the small pills: the full names are too long for a 76px circle. */
const SHORT: Record<string, [string, string]> = {
  'food-restaurant': ['Food', 'ఫుడ్'],
  education: ['Education', 'విద్య'],
  'real-estate-construction': ['Real Estate', 'రియల్ ఎస్టేట్'],
  'home-interiors-hardware': ['Interiors', 'ఇంటీరియర్స్'],
  'clothing-textiles': ['Clothing', 'దుస్తులు'],
  automobile: ['Auto', 'ఆటో'],
  'hospital-health': ['Health', 'హెల్త్'],
  'solar-water-industrial': ['Solar', 'సోలార్'],
  'events-catering': ['Events', 'ఈవెంట్స్'],
  'retail-gifts-crackers': ['Retail', 'రిటైల్'],
  'agriculture-dairy-aqua': ['Agri', 'వ్యవసాయం'],
  'electronics-mobiles': ['Mobiles', 'మొబైల్స్'],
  'software-business-services': ['Software', 'సాఫ్ట్‌వేర్'],
  travel: ['Travel', 'ట్రావెల్'],
  jewellery: ['Jewellery', 'జ్యువెలరీ'],
  'beauty-salon': ['Beauty', 'బ్యూటీ'],
  'insurance-finance': ['Finance', 'ఫైనాన్స్'],
  'temple-devotional': ['Temple', 'ఆలయం'],
  'gym-fitness': ['Gym', 'జిమ్'],
  'home-services-cleaning': ['Cleaning', 'క్లీనింగ్'],
  'dts-own-promos': ['DTS', 'DTS'],
  hostel: ['Hostel', 'హాస్టల్'],
  'marriage-matrimony': ['Matrimony', 'వివాహం'],
}

const hash = (s: string) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7)
const rgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
const hex2 = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0')

/** mix(a, b, t): t = 0 gives a, t = 1 gives b */
export function mix(a: string, b: string, t: number) {
  const x = rgb(a)
  const y = rgb(b)
  return `#${hex2(x[0] + (y[0] - x[0]) * t)}${hex2(x[1] + (y[1] - x[1]) * t)}${hex2(x[2] + (y[2] - x[2]) * t)}`
}

export interface CatLook {
  /** the hero frame colour */
  bg: string
  /** the page band around the frame (desktop): a darker shade of the same colour */
  page: string
  /** the dark dot in the "explore" circle */
  dot: string
  /** "r g b" of bg, for the desktop header tone */
  rgbText: string
}

export function catLook(slug: string): CatLook {
  const bg = BG[slug] ?? FALLBACK[hash(slug) % FALLBACK.length]
  const [r, g, b] = rgb(bg)
  return { bg, page: mix(bg, '#06060a', 0.52), dot: mix(bg, '#000000', 0.5), rgbText: `${r} ${g} ${b}` }
}

export function catShort(slug: string, lang: 'en' | 'te', fallback: string) {
  return SHORT[slug]?.[lang === 'te' ? 1 : 0] ?? fallback
}
