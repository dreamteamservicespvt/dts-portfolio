// Turns brief/data.json + te.json into the normalised Content shape.
// Plain JS so the Node seed script (scripts/seed-firestore.mjs) and the app share one mapping.

const slugify = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const DESIGN_IDS = ['logo', 'poster', 'visiting-card', 'gbp', 'social-setup']

const PLATFORMS = ['instagram', 'facebook', 'youtube']
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '')

/** handle from a profile URL: instagram.com/abc -> @abc, youtube.com/@abc -> @abc */
export function handleFrom(url) {
  try {
    const u = new URL(url)
    if (u.searchParams.get('id')) return ''
    const seg = u.pathname.split('/').filter(Boolean)
    if (!seg.length) return ''
    const first = seg[0] === 'c' || seg[0] === 'channel' || seg[0] === 'user' ? seg[1] : seg[0]
    if (!first || ['profile.php', 'people', 'pages', 'share', 'reel', 'p', 'watch', 'shorts'].includes(first)) return ''
    return first.startsWith('@') ? first : `@${first}`
  } catch {
    return ''
  }
}

/** Find the client a social.json / screenshot entry belongs to (slug, alias, website slug or name). */
export function matchClient(clients, key, name) {
  const k = norm(key)
  const n = norm(name)
  return (
    clients.find((c) => norm(c.slug) === k || (c.aliases || []).some((a) => norm(a) === k) || (c.websites || []).some((w) => norm(w) === k)) ||
    (n ? clients.find((c) => norm(c.name) === n) : undefined)
  )
}

/**
 * Clients = data.json clients[] (social clients, merged profiles) + one auto profile for every website
 * not already linked to a client. links = src/data/social-links.json { [clientSlug]: {instagram, facebook, youtube, handles?, rank?} }.
 */
function buildClients(raw, te, websites, links) {
  const bySlug = Object.fromEntries(websites.map((w) => [w.slug, w]))
  const used = new Set()
  const kindTe = te.clientKinds || {}
  const list = (raw.clients || []).map((c) => {
    const sites = (c.websites || []).filter((s) => bySlug[s])
    sites.forEach((s) => used.add(s))
    const site = sites[0] ? bySlug[sites[0]] : null
    const services = [...new Set([...(sites.length ? ['websites'] : []), ...(c.services || [])])]
    return {
      ...c,
      kind: c.kind || site?.kind,
      kind_te: c.kind_te || (c.kind ? kindTe[c.kind] : site?.kind_te),
      city_te: c.city_te || (c.city ? te.clientCity?.[c.city] : undefined),
      logo: c.logo !== undefined ? c.logo : site?.logo ?? null,
      logoTile: c.logoTile || site?.logoTile,
      services,
      websites: sites,
      software: c.software || [],
      testimonials: (c.testimonials || []).map((x) => ({ ...x, title_te: x.title_te || te.testimonials?.[x.id]?.title, role_te: x.role_te || te.testimonials?.[x.id]?.role })),
      social: c.social || [],
    }
  })
  for (const w of websites) {
    if (used.has(w.slug)) continue
    list.push({ slug: w.slug, name: w.name, kind: w.kind, kind_te: w.kind_te, logo: w.logo, logoTile: w.logoTile, services: ['websites'], websites: [w.slug], software: [], social: [], testimonials: [] })
  }
  // social links from social.json (sync-assets) fill in what data.json does not have
  for (const c of list) {
    const l = links[c.slug]
    const have = new Set(c.social.map((x) => x.platform))
    for (const p of PLATFORMS) {
      const url = c[p] || l?.[p]
      if (url && !have.has(p)) c.social.push({ platform: p, url, handle: l?.handles?.[p] || handleFrom(url) })
      delete c[p]
    }
    if (c.social.length && !c.services.includes('social')) c.services.push('social')
    if (l?.rank && c.socialRank === undefined) c.socialRank = l.rank
  }
  return list.map((c, i) => ({ ...c, order: i, active: true }))
}

/** @param {any} raw data.json  @param {any} te te.json  @param {any} [links] social-links.json  @returns {import('./types').Content} */
export function buildContent(raw, te, links = {}) {
  const c = raw.company
  const words = te.socialItemWords || {}
  const teItem = (s) => {
    const m = /^(\d+)\s+(.*)$/.exec(s)
    if (m && words[m[2]]) return `${m[1]} ${words[m[2]]}`
    return words[s] || s
  }
  const websites = raw.websites.map((w, i) => ({
    ...w,
    kind_te: te.websites[w.slug]?.kind,
    desc_te: te.websites[w.slug]?.desc,
    order: i,
    active: true,
  }))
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
    websites,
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
    clients: buildClients(raw, te, websites, links),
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
