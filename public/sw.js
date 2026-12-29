// Keeps the videos page on the phone after "Install app", so it opens without internet too (the ads themselves stream).
// Always the network first for pages and lists: a new deploy shows at once. Only hashed files (/assets, /fonts) come from the store.
// To switch it off for everyone: replace this file with one that calls self.registration.unregister() and deploy.
const PAGES = 'dts-pages-1'
const FILES = 'dts-files-1'
const MAX_FILES = 160
const isFile = (p) => p.startsWith('/assets/') || p.startsWith('/fonts/')
const isList = (p) => p === '/data/videos.json' || p === '/api/videos' || p.startsWith('/brand/') || p.endsWith('.webmanifest')

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith('dts-') && k !== PAGES && k !== FILES) await caches.delete(k)
      await self.registration.navigationPreload?.enable()
      await self.clients.claim()
    })(),
  ),
)

async function keep(name, key, res) {
  if (!res || !res.ok || res.redirected || res.type !== 'basic') return
  const copy = res.clone()
  const c = await caches.open(name)
  await c.put(key, copy)
  if (name !== FILES) return
  const keys = await c.keys()
  for (const old of keys.slice(0, Math.max(0, keys.length - MAX_FILES))) await c.delete(old)
}

async function pageFirst(e, url) {
  try {
    const res = (await e.preloadResponse) || (await fetch(e.request))
    e.waitUntil(keep(PAGES, url.pathname, res.clone()))
    return res
  } catch (err) {
    const c = await caches.open(PAGES)
    const hit = (await c.match(url.pathname)) || (await c.match('/ads/videos'))
    if (hit) return hit
    throw err
  }
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/admin') || e.request.headers.has('range')) return
  if (e.request.mode === 'navigate') return e.respondWith(pageFirst(e, url))
  if (isFile(url.pathname)) {
    e.respondWith(
      caches.match(e.request).then(
        (hit) =>
          hit ||
          fetch(e.request).then((res) => {
            e.waitUntil(keep(FILES, e.request, res.clone()))
            return res
          }),
      ),
    )
  } else if (isList(url.pathname)) {
    e.respondWith(
      fetch(e.request).then(
        (res) => {
          e.waitUntil(keep(PAGES, url.pathname, res.clone()))
          return res
        },
        async (err) => {
          const hit = await (await caches.open(PAGES)).match(url.pathname)
          if (hit) return hit
          throw err
        },
      ),
    )
  }
})

// the first visit loads its files before this worker runs: the page sends their addresses here
self.addEventListener('message', (e) => {
  const urls = Array.isArray(e.data?.keep) ? e.data.keep : []
  e.waitUntil(
    Promise.all(
      urls.map(async (u) => {
        const { origin, pathname } = new URL(u, location.origin)
        if (origin !== location.origin || pathname.startsWith('/admin')) return
        const name = isFile(pathname) ? FILES : PAGES
        const c = await caches.open(name)
        if (await c.match(pathname)) return
        await fetch(pathname).then((r) => keep(name, pathname, r)).catch(() => {})
      }),
    ),
  )
})
