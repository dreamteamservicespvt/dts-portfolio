// Turns brief/data.json + te.json into the normalised Content shape.
// Plain JS so the Node seed script (scripts/seed-firestore.mjs) and the app share one mapping.

const slugify = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const DESIGN_IDS = ['logo', 'poster', 'visiting-card', 'gbp', 'social-setup']

/** @param {any} raw data.json  @param {any} te te.json  @returns {import('./types').Content} */
export function buildContent(raw, te) {
  const c = raw.company
  const words = te.socialItemWords || {}
  const teItem = (s) => {
    const m = /^(\d+)\s+(.*)$/.exec(s)
    if (m && words[m[2]]) return `${m[1]} ${words[m[2]]}`
    return words[s] || s
  }
  return {
    company: {
      ...c,
      tagline_te: te.company.tagline,
      city_te: te.company.city,
      trustLine_te: te.company.trustLine,
      adBulkOffer: raw.adBulkOffer,
      adBulkOffer_te: te.company.adBulkOffer,
      websiteSectors: raw.websiteSectors.map((s) => ({ ...s, name_te: te.sectors[s.id] })),
    },
    services: raw.services.map((s, i) => ({
      ...s,
      name_te: te.services[s.id]?.name,
      short: te.serviceShortEn[s.id] || s.blurb,
      short_te: te.services[s.id]?.short,
      blurb_te: te.services[s.id]?.blurb,
      order: i,
      active: true,
    })),
    adPackages: raw.adPackages.map((p, i) => ({ ...p, duration_te: te.adPackages[p.id], order: i, active: true })),
    adSamples: Array.isArray(raw.adSamples) ? raw.adSamples : [],
    websites: raw.websites.map((w, i) => ({
      ...w,
      kind_te: te.websites[w.slug]?.kind,
      desc_te: te.websites[w.slug]?.desc,
      order: i,
      active: true,
    })),
    software: raw.software.map((s, i) => ({
      ...s,
      name_te: te.software[s.slug]?.name,
      desc_te: te.software[s.slug]?.desc,
      features: te.softwareFeaturesEn[s.slug] || [],
      features_te: te.software[s.slug]?.features,
      order: i,
      active: true,
    })),
    socialPackages: raw.socialPackages.map((p, i) => ({
      ...p,
      name_te: te.socialPackages[p.id]?.name,
      badge_te: te.socialPackages[p.id]?.badge,
      items_te: p.items.map(teItem),
      order: i,
      active: true,
    })),
    smmClients: raw.smmClients.map((name, i) => ({ id: slugify(name), name, order: i, active: true })),
    designItems: raw.designItems.map((d, i) => {
      const id = d.id || DESIGN_IDS[i] || slugify(d.name)
      return { ...d, id, name_te: te.designItems[id]?.name, unit_te: te.designItems[id]?.unit, order: i, active: true }
    }),
    combos: raw.combos.map((k, i) => ({
      ...k,
      name_te: te.combos[k.id]?.name,
      items_te: te.combos[k.id]?.items,
      order: i,
      active: true,
    })),
  }
}
