// Organization + Service JSON-LD from real data only (no ratings / reviews).
export function jsonLd(c, site) {
  const co = c.company
  const org = {
    '@type': 'ProfessionalService',
    '@id': `${site}/#org`,
    name: co.name,
    slogan: co.tagline,
    url: `${site}/`,
    logo: `${site}/brand/icon-512.png`,
    image: `${site}/og.png`,
    telephone: '+91-99599-35203',
    address: { '@type': 'PostalAddress', addressLocality: 'Kakinada', addressRegion: 'Andhra Pradesh', addressCountry: 'IN' },
    areaServed: 'IN',
    sameAs: Object.values(co.social).filter(Boolean).concat(co.website ? [co.website] : []),
    contactPoint: { '@type': 'ContactPoint', telephone: '+91-99599-35203', contactType: 'sales', availableLanguage: ['English', 'Telugu'] },
  }
  const svc = c.services.map((s) => ({
    '@type': 'Service',
    '@id': `${site}/${s.id}#service`,
    name: s.name,
    description: s.blurb,
    url: `${site}/${s.id}`,
    provider: { '@id': `${site}/#org` },
    areaServed: 'IN',
    ...(s.fromPrice != null
      ? { offers: { '@type': 'Offer', priceCurrency: 'INR', priceSpecification: { '@type': 'PriceSpecification', minPrice: s.fromPrice, priceCurrency: 'INR' } } }
      : {}),
  }))
  // the site search box in Google results opens the videos search (src/pages/AdVideos.tsx reads ?q=)
  const web = {
    '@type': 'WebSite',
    '@id': `${site}/#website`,
    url: `${site}/`,
    name: co.name,
    inLanguage: ['en', 'te'],
    publisher: { '@id': `${site}/#org` },
    potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${site}/ads/videos?q={search_term_string}` }, 'query-input': 'required name=search_term_string' },
  }
  return { '@context': 'https://schema.org', '@graph': [web, org, ...svc] }
}
