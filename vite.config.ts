import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { buildContent } from './src/data/bundle.js'
import { jsonLd } from './scripts/jsonld.mjs'
import videoCats from './src/data/video-cats.json'
import { catShort } from './src/lib/videoLook'

function seoHtml(site: string): Plugin {
  return {
    name: 'dts-seo-html',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
      const raw = JSON.parse(readFileSync('src/data/data.json', 'utf8'))
      const te = JSON.parse(readFileSync('src/data/te.json', 'utf8'))
      const ld = JSON.stringify(jsonLd(buildContent(raw, te), site)).replace(/</g, '\\u003c')
      return html.replaceAll('%SITE_URL%', site).replace('%JSON_LD%', ld)
      },
    },
  }
}

/** One app manifest per business type + one for all videos: /app/<slug>.webmanifest (see src/lib/install.ts). */
function videoApps(): Plugin {
  const icon = (src: string, size: number, purpose?: string) => ({ src: `/brand/${src}.png`, sizes: `${size}x${size}`, type: 'image/png', ...(purpose ? { purpose } : {}) })
  const app = (path: string, name: string, short_name: string, description: string) =>
    JSON.stringify({ id: path, name, short_name, description, start_url: path, scope: '/', display: 'standalone', background_color: '#000000', theme_color: '#000000', icons: [icon('icon-192', 192), icon('icon-512', 512), icon('icon-maskable-512', 512, 'maskable')] })
  const files = new Map<string, string>([['app/videos.webmanifest', app('/ads/videos', 'DTS Ad Videos', 'DTS Videos', 'Video ads by Dream Team Services, Kakinada')]])
  for (const c of videoCats.categories) {
    const s = catShort(c.slug, 'en', c.category)
    files.set(`app/${c.slug}.webmanifest`, app(`/ads/videos/${c.slug}`, `DTS ${s} ads`.replace('DTS DTS', 'DTS'), `DTS ${s}`.replace('DTS DTS', 'DTS'), `${c.category} video ads by Dream Team Services, Kakinada`))
  }
  files.set('app/festivals.webmanifest', app('/ads/videos/festivals', 'DTS Festival ads', 'DTS Festivals', 'Festival video ads by Dream Team Services, Kakinada'))
  files.set('app/new-year.webmanifest', app('/ads/videos/new-year', 'DTS New Year ads', 'DTS New Year', 'New Year video ads by Dream Team Services, Kakinada'))
  return {
    name: 'dts-video-apps',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const body = files.get((req.url ?? '').split('?')[0].slice(1))
        if (!body) return next()
        res.setHeader('content-type', 'application/manifest+json')
        res.end(body)
      })
    },
    generateBundle(options) {
      if (!String(options.dir).includes('.ssr')) for (const [fileName, source] of files) this.emitFile({ type: 'asset', fileName, source })
    },
  }
}

export default defineConfig(({ mode, isSsrBuild }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const site = (env.VITE_SITE_URL || 'https://dts-portfolio.vercel.app').replace(/\/+$/, '')
  return {
    plugins: [react(), seoHtml(site), videoApps()],
    // The server part (/api) runs only on Vercel: the local page asks the live one, so /admin > Sync works here too. Not in the emulator or preview tests.
    server: env.VITE_USE_EMULATOR === '1' ? {} : { proxy: { '/api': { target: 'https://www.thedreamteamservices.com', changeOrigin: true }, '/os-push': { target: 'https://dreamteamos.vercel.app', changeOrigin: true, rewrite: () => '/api/send-notification' } } },
    preview: { proxy: {} },
    // Dev only. Firebase is loaded late (dynamic imports): prepared together from the start, or auth and app can end up as two
    // copies ("Component auth has not been registered yet", /admin stays on its spinner). The emulator test server keeps its
    // own cache, so it cannot replace files under the founder's preview on 5173.
    optimizeDeps: { include: ['firebase/app', 'firebase/auth', 'firebase/firestore/lite'] },
    cacheDir: env.VITE_USE_EMULATOR === '1' ? 'node_modules/.vite-emulator' : 'node_modules/.vite',
    build: {
      target: 'es2020',
      cssCodeSplit: true,
      // the SSR build only feeds scripts/postbuild.mjs (page text at build time)
      copyPublicDir: !isSsrBuild,
      rollupOptions: isSsrBuild ? {} : {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/motion') || id.includes('node_modules/framer-motion')) return 'motion'
            if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) return 'react'
          },
        },
      },
    },
  }
})
