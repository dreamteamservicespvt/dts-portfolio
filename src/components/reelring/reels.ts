/** Short muted loops cut from real client ads (public/reels, 540x960, made from the Ad Factory samples). */
export interface Reel {
  src: string
  poster: string
  label: string
  /** where a tap goes: that reel's ad, open in the /ads/videos player */
  to: string
}

/** reel -> the ad a tap opens in the player: [category slug, Drive id]. Syam and Javani = their real ads; the rest = a close-looking ad
 * of the same business type (founder 27 Dec: any ad of that type is fine, as long as a tap plays a video) */
const AD: Record<string, [string, string]> = {
  sri_satya_bride: ['jewellery', '1ix3Y3TcknZX1CpWqJbanaELLozpg0Dpv'],
  bhavans_school: ['education', '1kFY_7YdfXIqTfTIuIkjhK9bxbMyvqlD-'],
  rebuild_fitness_bday: ['gym-fitness', '1x4ze9aRMeoWA19uLns02qfI7_AiDTuEq'],
  druthi_sarees: ['clothing-textiles', '17XObUiz_AllUWy-up_vaBIqwNJvy6FGu'],
  tirumala_sai_destini: ['automobile', '1M94AECCequyW_cZcwvVz-BpNAUMh_NAZ'],
  javani_dance: ['education', '1K0NczViMLRZm4vKh5q7xLW92A31lrYPr'],
  darsis_chocolate: ['retail-gifts-crackers', '1XugbqWcwJxu4yRgYV--TDojkOewHedeV'],
  liveteck_diwali: ['home-interiors-hardware', '1wVpqTmYpPwu6XOoP3trvrkTh1c0pIi6b'],
  tooth_story_dental: ['hospital-health', '1XkzjqdGUXkziOpCaI5TEi0Ng74pCsDDB'],
  s_cube_homes: ['real-estate-construction', '1mu0OchiZDucpjsXWLYpBic7C1vviGLD9'],
  rani_pest_control: ['home-services-cleaning', '1mLAwTtNMANS4tofnUZBQaZp5u3TNAsmz'],
  mukesh_jewellery_closeups: ['jewellery', '12FzD1SMZdrIVRSP6d-CoeWE1ZEJF8gEV'],
  rebuild_womens: ['gym-fitness', '1PBf51YLOWI8yHxO2A0_yjpRWrLJW-R_h'],
  syam_gold_covering: ['jewellery', '1MCK8UCEv6K4uoMwPOrxgj5SDbIJ-VEMl'],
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

export const REELS: Reel[] = LIST.map(([n, label]) => ({
  src: `/reels/${n}.mp4`,
  poster: `/reels/${n}.jpg`,
  label,
  to: AD[n] ? `/ads/videos/${AD[n][0]}?v=${AD[n][1]}` : '/ads/videos',
}))
export const reelAt = (i: number) => REELS[((i % REELS.length) + REELS.length) % REELS.length]
