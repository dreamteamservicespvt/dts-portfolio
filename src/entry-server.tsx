import { Writable } from 'node:stream'
import { renderToPipeableStream } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom/server'
import App from './App'

/** Build time only (scripts/postbuild.mjs): the finished HTML of one route, lazy pages included. */
export function render(path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    let html = ''
    let failed: unknown = null
    const sink = new Writable({
      write(chunk, _enc, next) { html += chunk; next() },
      final(next) { next(); if (failed) reject(failed); else resolve(html) },
    })
    const { pipe } = renderToPipeableStream(
      <StaticRouter location={path}>
        <App />
      </StaticRouter>,
      { onAllReady: () => pipe(sink), onError: (e) => { failed = e }, onShellError: reject },
    )
  })
}
