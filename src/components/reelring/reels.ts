/** Short muted loops cut from real client ads (public/reels, 540x960, made from the Ad Factory samples). */
export interface Reel {
  src: string
  poster: string
  label: string
}

const LIST: [string, string][] = [
  ['sri_satya_bride', "Bridal"],
  ['bhavans_school', "School"],
  ['rebuild_fitness_bday', 'Rebuild Fitness'],
  ['druthi_sarees', "Sarees"],
  ['tirumala_sai_destini', "Client ad"],
  ['javani_dance', "Javani Spiritual Hub"],
  ['darsis_chocolate', "Chocolates"],
  ['liveteck_diwali', "LiveTeck"],
  ['tooth_story_dental', "Dental clinic"],
  ['s_cube_homes', "Homes"],
  ['rani_pest_control', "Pest control"],
  ['mukesh_jewellery_closeups', "Jewellery"],
  ['rebuild_womens', "Rebuild Women's"],
  ['syam_gold_covering', "Gold covering"],
]

export const REELS: Reel[] = LIST.map(([n, label]) => ({ src: `/reels/${n}.mp4`, poster: `/reels/${n}.jpg`, label }))
export const reelAt = (i: number) => REELS[((i % REELS.length) + REELS.length) % REELS.length]
