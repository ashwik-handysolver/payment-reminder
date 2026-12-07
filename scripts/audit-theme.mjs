// 60-30-10 audit: screenshots each screen at 1440, measures forest and violet by area
// (pixel classification of the screenshot), and lists every visible element whose
// computed style uses a violet token, so each use can be checked against the allowed list.
// Usage: node scripts/audit-theme.mjs [outDir] [baseUrl]
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import puppeteer from 'puppeteer-core'

const outDir = resolve(process.argv[2] ?? 'docs/design-review/theme')
const baseUrl = process.argv[3] ?? 'http://localhost:5173'
const port = 9300 + (process.pid % 500)

const executablePath = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
]
  .filter(Boolean)
  .find((p) => existsSync(p))
if (!executablePath) throw new Error('No Edge/Chrome found. Set BROWSER_PATH.')
mkdirSync(outDir, { recursive: true })

const child = spawn(
  executablePath,
  [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${resolve(tmpdir(), `theme-audit-${process.pid}`)}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--hide-scrollbars',
    'about:blank',
  ],
  { stdio: 'ignore' },
)

async function connect() {
  for (let i = 0; i < 40; i++) {
    try {
      return await puppeteer.connect({
        browserURL: `http://127.0.0.1:${port}`,
        defaultViewport: null,
      })
    } catch {
      await new Promise((r) => setTimeout(r, 250))
    }
  }
  throw new Error('Could not connect to the browser')
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/** Share of pixels in the forest and violet families. Semantic hues are ignored. */
async function measure(page, png) {
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const ctx = c.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const { data } = ctx.getImageData(0, 0, c.width, c.height)
    let forest = 0
    let violet = 0
    const total = data.length / 4
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] / 255
      const g = data[i + 1] / 255
      const b = data[i + 2] / 255
      const max = Math.max(r, g, b)
      const min = Math.min(r, g, b)
      const l = (max + min) / 2
      const d = max - min
      if (d < 0.02) continue
      const s = d / (1 - Math.abs(2 * l - 1))
      let h
      if (max === r) h = 60 * (((g - b) / d) % 6)
      else if (max === g) h = 60 * ((b - r) / d + 2)
      else h = 60 * ((r - g) / d + 4)
      if (h < 0) h += 360
      if (h >= 235 && h <= 280 && s > 0.3 && l < 0.97) violet++
      else if (h >= 95 && h <= 180 && l < 0.42 && s > 0.12) forest++
    }
    return { forest: (forest / total) * 100, violet: (violet / total) * 100 }
  }, png.toString('base64'))
}

/** Visible elements whose computed colours use a violet token. */
async function violetUses(page) {
  return page.evaluate(() => {
    const VIOLET = [
      'rgb(91, 63, 224)',
      'rgb(180, 166, 255)',
      'rgb(236, 232, 253)',
      'rgb(74, 47, 201)',
      'rgb(226, 220, 252)',
    ]
    const isViolet = (v) =>
      VIOLET.some((c) => v.includes(c)) || (/oklab|color-mix/.test(v) && false)
    const props = [
      'color',
      'backgroundColor',
      'borderTopColor',
      'borderLeftColor',
      'textDecorationColor',
      'fill',
      'stroke',
    ]
    const out = new Map()
    for (const el of document.querySelectorAll('body *')) {
      const rect = el.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) continue
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue
      for (const pseudo of [null, '::before', '::after']) {
        const st = pseudo ? getComputedStyle(el, pseudo) : cs
        if (pseudo && (st.content === 'none' || st.content === 'normal')) continue
        for (const p of props) {
          const v = st[p]
          // Text colour only matters if the element has its own text.
          if (
            p === 'color' &&
            !pseudo &&
            ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) &&
            el.tagName !== 'svg'
          )
            continue
          if (p === 'borderTopColor' && st.borderTopWidth === '0px') continue
          if (p === 'borderLeftColor' && st.borderLeftWidth === '0px') continue
          if ((p === 'fill' || p === 'stroke') && !(el instanceof SVGElement)) continue
          if (!isViolet(v) && !/rgba\(91, 63, 224|rgba\(236, 232, 253|oklab/.test(v)) continue
          if (/oklab/.test(v) && !/0\.\d/.test(v)) continue
          const label =
            el.getAttribute('aria-label') ||
            el.closest('[aria-label]')?.getAttribute('aria-label') ||
            (el.textContent || '').trim().slice(0, 40)
          const key = `${el.tagName.toLowerCase()}${pseudo ?? ''} · ${p} · ${label}`
          out.set(key, (out.get(key) ?? 0) + 1)
        }
      }
    }
    return [...out.entries()].map(([k, n]) => (n > 1 ? `${k} (×${n})` : k))
  })
}

const browser = await connect()
const report = []
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])

  const open = async (path, ready = '[data-row-key]') => {
    await page.goto(`${baseUrl}${path}`, { waitUntil: 'networkidle0' })
    await page.evaluate(() => document.fonts.ready)
    if (ready) await page.waitForSelector(ready)
    await wait(500)
  }

  const screens = [
    { id: 'bills', path: '/bills', run: async () => {} },
    {
      id: 'bills-selection',
      path: '/bills',
      run: async () => {
        const boxes = await page.$$('[data-row-key^="p:"] [role="checkbox"]')
        for (const b of boxes.slice(1, 4)) await b.click()
        await page.mouse.move(700, 120)
        await wait(400)
      },
    },
    {
      id: 'bills-filtered',
      path: '/bills?age=overdue_10_24&open=',
      run: async () => {},
    },
    {
      id: 'bills-sheet',
      path: '/bills?group=bill',
      run: async () => {
        const id = await page.$eval('[data-row-key^="b:"]', (el) => el.dataset.rowKey.slice(2))
        await open(`/bills?group=bill&bill=${id}`)
      },
    },
    { id: 'placeholder', path: '/customers', ready: 'h1', run: async () => {} },
    { id: 'design', path: '/design', ready: 'h1', run: async () => {} },
    {
      id: 'design-colour',
      path: '/design',
      ready: 'h1',
      run: async () => {
        await page.$eval('#colour', (el) => el.scrollIntoView())
        await wait(400)
      },
    },
    {
      id: 'design-depth',
      path: '/design',
      ready: 'h1',
      run: async () => {
        await page.$eval('#depth', (el) => el.scrollIntoView())
        await wait(400)
      },
    },
  ]

  for (const s of screens) {
    await open(s.path, s.ready ?? '[data-row-key]')
    await s.run()
    const png = await page.screenshot({ path: `${outDir}/${s.id}.png` })
    const area = await measure(page, Buffer.from(png))
    const uses = await violetUses(page)
    report.push({
      screen: s.id,
      forest: area.forest.toFixed(1),
      violet: area.violet.toFixed(1),
      uses,
    })
    console.log(
      `${s.id.padEnd(16)} forest ${area.forest.toFixed(1)}%  violet ${area.violet.toFixed(2)}%`,
    )
    for (const u of uses) console.log(`    ${u}`)
  }
  writeFileSync(`${outDir}/report.json`, JSON.stringify(report, null, 2))
} finally {
  await browser.close().catch(() => {})
  child.kill()
}
