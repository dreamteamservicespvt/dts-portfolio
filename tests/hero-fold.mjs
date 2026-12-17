// Home hero must fit one screen: every service tile + the WhatsApp button fully visible above the tab bar.
// Run against vite preview on :4173:  node tests/hero-fold.mjs [--shots]
import { chromium, webkit } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE = process.env.BASE || 'http://localhost:4173'
const shots = process.argv.includes('--shots')
const sizes = [[360, 640], [375, 667], [390, 844], [412, 915], [430, 932], [768, 1024], [1366, 768], [1440, 900], [1920, 1080]]
const fails = []
let n = 0
for (const [ename, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await engine.launch()
  for (const lang of ['en', 'te']) {
    for (const theme of ['light', 'dark']) {
      for (const [w, h] of sizes) {
        if (theme === 'dark' && lang === 'te') continue
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: ename === 'chromium' && w < 768, hasTouch: w < 1024 })
        await ctx.addInitScript(([l, t]) => {
          sessionStorage.setItem('dts.intro', '1')
          localStorage.setItem('dts.lang', l)
          if (t === 'dark') localStorage.setItem('dts.theme', 'dark')
        }, [lang, theme])
        const page = await ctx.newPage()
        await page.goto(BASE + '/', { waitUntil: 'load' })
        await page.waitForTimeout(900)
        const r = await page.evaluate(() => {
          const vh = window.innerHeight
          const bar = document.querySelector('nav[aria-label="Tabs"]')
          const barTop = bar && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect().top : vh
          const els = [...document.querySelectorAll('[data-testid^="hero-"]')].filter((e) => e.getBoundingClientRect().width > 0)
          const bad = els.filter((e) => e.getBoundingClientRect().bottom > barTop + 0.5).map((e) => `${e.dataset.testid} bottom=${Math.round(e.getBoundingClientRect().bottom)} > ${Math.round(barTop)}`)
          const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
          return { bad, count: els.length, overflow, dark: document.documentElement.classList.contains('dark') }
        })
        n++
        const label = `${ename} ${lang} ${theme} ${w}x${h}`
        if (r.count < 7) fails.push(`${label}: only ${r.count} hero items visible`)
        if (r.bad.length) fails.push(`${label}: below the fold: ${r.bad.join('; ')}`)
        if (r.overflow) fails.push(`${label}: horizontal overflow`)
        if (r.dark !== (theme === 'dark')) fails.push(`${label}: theme ${r.dark ? 'dark' : 'light'} applied`)
        if (shots) {
          mkdirSync(`shots-review/hero/${ename}`, { recursive: true })
          await page.screenshot({ path: `shots-review/hero/${ename}/${lang}-${theme}-${w}x${h}.png` })
        }
        await ctx.close()
      }
    }
  }
  await browser.close()
}
console.log(fails.length ? `FAIL ${fails.length}/${n}:\n${fails.join('\n')}` : `hero fits one screen: ${n}/${n} checks passed`)
process.exit(fails.length ? 1 : 0)
