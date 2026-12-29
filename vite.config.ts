import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { buildContent } from './src/data/bundle.js'
import { jsonLd } from './scripts/jsonld.mjs'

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

export default defineConfig(({ mode, isSsrBuild }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const site = (env.VITE_SITE_URL || 'https://dts-portfolio.vercel.app').replace(/\/+$/, '')
  return {
    plugins: [react(), seoHtml(site)],
    // The server part (/api) runs only on Vercel: the local page asks the live one, so /admin > Sync works here too. Not in the emulator or preview tests.
    server: env.VITE_USE_EMULATOR === '1' ? {} : { proxy: { '/api': { target: 'https://www.thedreamteamservices.com', changeOrigin: true } } },
    preview: { proxy: {} },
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
