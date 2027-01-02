// Route -> title/description. Plain JS: used by the app (useSeo) and by scripts/postbuild.mjs
// (static per-route HTML so WhatsApp/Google previews show the right title without JS).

const inr = (n) => '₹' + new Intl.NumberFormat('en-IN').format(n)
const BRAND = 'Dream Team Services'
const SVC = { websites: 'Website', social: 'Social media', ads: 'Video ads', software: 'Software', design: 'Logo & design' }
/** 1200x630 JPEG link preview from a Cloudinary video testimonial (frame at 2 s) */
const posterOg = (t) => {
  const src = t.poster || t.videoUrl.replace(/\.(mp4|mov|webm)$/i, '.jpg').replace('/video/upload/', '/video/upload/so_2/')
  return src.includes('res.cloudinary.com/') ? src.replace(/\/video\/upload\/(so_[^/,]+)?\/?/, (_m, so) => `/video/upload/${so ? so + ',' : ''}w_1200,h_630,c_fill,g_auto,q_auto/`) : src
}

/** Whole sentences, as many as Google shows (about 165 characters). The first one always stays. */
const join = (first, ...rest) => rest.reduce((s, x) => (s.length + x.length + 1 <= 165 ? `${s} ${x}` : s), first)

/** @param {import('../data/types').Content} c  @param {{ total: number, categories: { category: string, slug: string, count: number }[] }} [vc] video-cats.json */
export function routeList(c, vc) {
  const routes = [
    { path: '/', title: `Video Ads, Websites & Software in Kakinada | ${BRAND}`, description: `AI video ads from ${inr(499)}, business websites from ${inr(4999)}, school & gym software, social media management and branding. Dream Team Services, Kakinada. WhatsApp 99599 35203.` },
    { path: '/ads', title: `AI Video Ads from ${inr(499)} – ${BRAND}`, description: `Promotional and cinematic AI video ads: 15 sec, 30 sec, 45 sec and 1 min. Every ad includes 1 free poster. ${c.company.adBulkOffer}.` },
    ...c.adPackages.map((p) => ({ path: `/ads/${p.id}`, title: `${p.duration} Video Ad – ${inr(p.promotional)} Promotional, ${inr(p.cinematic)} Cinematic | ${BRAND}`, description: `${p.duration} AI video ad for your business: Promotional ${inr(p.promotional)}, Cinematic ${inr(p.cinematic)}. 1 free poster with every ad.` })),
    ...(vc
      ? [
          { path: '/ads/videos', title: `${vc.total} Ad Videos We Made – Newest First | ${BRAND}`, description: `Watch ${vc.total} real video ads Dream Team Services made for businesses: ${vc.categories.slice(0, 3).map((x) => x.category).join(', ')} and more. Telugu, Hindi, Tamil, Kannada and English ads. Search by shop, town or business. Video ads from ${inr(499)}.` },
          { path: '/ads/videos/festivals', title: `Festival Ad Videos – New Year ${inr(499)} and ${inr(999)} | ${BRAND}`, description: `New Year greeting and offer video ads Dream Team Services made for shops, schools, hospitals and more. 2-clip ad ${inr(499)}, 4-clip ad ${inr(999)}, 6-clip ad ${inr(1499)}.` },
          { path: '/ads/videos/new-year', title: `New Year Ad Videos – ${inr(499)} and ${inr(999)} | ${BRAND}`, description: `Real New Year video ads made by Dream Team Services, Kakinada, for every kind of business. 2-clip ad ${inr(499)}, 4-clip ad ${inr(999)}, 6-clip ad ${inr(1499)}. Want one for your business?` },
          ...vc.categories.map((x) => ({ path: `/ads/videos/${x.slug}`, title: `${x.count} ${x.category} Ad Videos | ${BRAND}`, description: `${x.count} real ${x.category.toLowerCase()} video ads made by Dream Team Services, Kakinada. Want one for your business? Video ads from ${inr(499)}.` })),
        ]
      : []),
    { path: '/cinematic', title: `Cinematic Ad Films in a 3D Theatre | ${BRAND}`, description: `Step into our 3D cinema hall, choose your seat and watch on the big screen. Cinematic ads for your business from ${inr(Math.min(...c.adPackages.map((p) => p.cinematic)))}. Dream Team Services, Kakinada.` },
    { path: '/websites', title: `Business Websites from ${inr(4999)} – ${c.websites.length} live websites | ${BRAND}`, description: `See ${c.websites.length} real websites we built for businesses, shops, gyms, schools and services. Professional design, mobile friendly, SEO, WhatsApp button. From ${inr(4999)}.` },
    ...c.company.websiteSectors.map((s) => ({ path: `/websites/${s.id}`, title: `${s.name} Websites – ${BRAND}`, description: `Websites we built for ${s.name.toLowerCase()} businesses. Want one like these? Starting at ${inr(4999)}.` })),
    ...c.websites.map((w) => ({ path: `/websites/p/${w.slug}`, title: `${w.name} – Website by ${BRAND}`, description: join(w.desc, `${w.kind} website built by Dream Team Services.`, `Want a website like this? From ${inr(4999)}.`), image: `/shots/${w.slug}-desktop.webp` })),
    { path: '/software', title: `School & Gym Management Software – ${BRAND}`, description: 'Ready software for schools and gyms, or custom software built for your business. Ask the price on WhatsApp.' },
    ...c.software.map((s) => ({ path: `/software/${s.slug}`, title: `${s.name} | ${BRAND}`, description: s.desc })),
    { path: '/social', title: `Social Media Management from ${inr(10000)}/month – ${BRAND}`, description: `Monthly videos, posters, posts, stories and Meta ads management. Starter ${inr(10000)}, Plus ${inr(14999)}, Pro ${inr(20000)}, Ultra Pro ${inr(30000)} per month.` },
    ...c.socialPackages.map((p) => ({ path: `/social/${p.id}`, title: `${p.name} Social Media Package – ${inr(p.price)}/month | ${BRAND}`, description: `${p.name}: ${p.items.join(', ')}. ${inr(p.price)} per month.` })),
    { path: '/clients', title: `Our Clients – ${c.clients.length} businesses | ${BRAND}`, description: `Websites, social media, video ads and software we made for ${c.clients.length} businesses in Andhra Pradesh. See each client and their video reviews.` },
    ...c.clients.map((cl) => {
      const did = cl.services.map((s) => SVC[s] || s).join(', ')
      const review = cl.testimonials[0]
      return {
        path: `/clients/${cl.slug}`,
        title: `${cl.name} – ${did} Client of ${BRAND}`,
        description: join(
          `${cl.name}${cl.kind ? ` (${cl.kind}${cl.city ? `, ${cl.city}` : ''})` : ''}: ${did} by Dream Team Services.`,
          review ? `Watch ${review.person || 'the owner'}'s video review.` : 'See the work we did for them.',
          'Want the same for your business? WhatsApp 99599 35203.',
        ),
        image: review ? posterOg(review) : cl.websites[0] ? `/shots/${cl.websites[0]}-desktop.webp` : undefined,
      }
    }),
    { path: '/design', title: `Logo, Poster & Visiting Card Design from ${inr(249)} – ${BRAND}`, description: join(...c.designItems.map((d) => `${d.name} ${inr(d.price)}.`)) },
  ]
  // Google cuts long titles (about 60-70 characters): the short brand name keeps the useful words in sight
  return routes.map((r) => (r.title.length > 70 ? { ...r, title: r.title.replace(BRAND, 'DTS') } : r))
}

/** @param {import('../data/types').Content} c  @param {string} path  @param {any} [vc] */
export function metaFor(c, path, vc) {
  const list = routeList(c, vc)
  return list.find((r) => r.path === path) || list[0]
}
