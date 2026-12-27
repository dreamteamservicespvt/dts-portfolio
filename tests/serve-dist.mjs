// dist/ served the way Vercel does it (cleanUrls + 404.html with status 404), to test the shipped pages.
// node tests/serve-dist.mjs [port]
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json' }
const port = Number(process.argv[2] || 4180)
createServer(async (req, res) => {
  const p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replaceAll('\\', '/')
  const files = p === '/' ? ['/index.html'] : extname(p) ? [p] : [`${p}.html`]
  for (const f of files) {
    try {
      const body = await readFile(join('dist', f))
      res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' })
      return res.end(body)
    } catch { /* next */ }
  }
  res.writeHead(404, { 'content-type': TYPES['.html'] })
  res.end(await readFile('dist/404.html'))
}).listen(port, () => console.log(`dist on http://localhost:${port}`))
