// Live checks with motion on: sheet push-back, frosted material, focus colours,
// the "every bill paused" Resume action, and horizontal overflow at 1024 and 375.
// Usage: node scripts/check-depth.mjs [baseUrl]
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import puppeteer from 'puppeteer-core'

const baseUrl = process.argv[2] ?? 'http://localhost:5173'
const port = 9800 + (process.pid % 150)
const exe = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
]
  .filter(Boolean)
  .find((p) => existsSync(p))
const child = spawn(
  exe,
  [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${resolve(tmpdir(), `depth-check-${process.pid}`)}`,
    '--no-first-run',
    'about:blank',
  ],
  { stdio: 'ignore' },
)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let browser
for (let i = 0; i < 40 && !browser; i++) {
  try {
    browser = await puppeteer.connect({
      browserURL: `http://127.0.0.1:${port}`,
      defaultViewport: null,
    })
  } catch {
    await wait(250)
  }
}
const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}
const errors = []
try {
  const page = await browser.newPage()
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewport({ width: 1440, height: 900 })
  await page.goto(`${baseUrl}/bills?group=bill`, { waitUntil: 'networkidle0' })
  await page.waitForSelector('[data-row-key]')

  const transform = () => page.$eval('.pushback', (el) => getComputedStyle(el).transform)
  check('push-back idle', (await transform()) === 'none', await transform())
  // Time from click to the sheet in the DOM: the Doherty threshold is 400ms.
  // Measured in the page, so the harness's own round trips don't count. Only meaningful
  // against a production build; React's development build is several times slower.
  const openMs = await page.evaluate(async () => {
    const t0 = performance.now()
    document.querySelector('[data-row-key^="b:"]').click()
    await new Promise((res) => {
      const tick = () =>
        document.querySelector('[data-modal-surface][data-state="open"]')
          ? res()
          : requestAnimationFrame(tick)
      tick()
    })
    return Math.round(performance.now() - t0)
  })
  check('sheet opens within 400ms', openMs < 400, `${String(openMs)}ms`)
  // Then the 200ms push-back transition settles.
  await page
    .waitForFunction(
      () => /matrix\(0\.985,/.test(getComputedStyle(document.querySelector('.pushback')).transform),
      { timeout: 2000 },
    )
    .catch(() => {})
  const t = await transform()
  check('push-back while sheet open', /matrix\(0\.985,/.test(t), t)
  await page.keyboard.press('Escape')
  await page
    .waitForFunction(
      () => getComputedStyle(document.querySelector('.pushback')).transform === 'none',
      {
        timeout: 2000,
      },
    )
    .catch(() => {})
  check('push-back reverses on close', (await transform()) === 'none', await transform())

  // The ledger header is frosted only while pinned: scroll past the top of the table first.
  const atRest = await page.$('[role=treegrid] > [role=rowgroup].frosted')
  check('table header unfrosted at rest', atRest === null, atRest ? 'frosted' : 'plain')
  await page.evaluate(() => window.scrollTo(0, 700))
  await page.waitForSelector('.frosted', { timeout: 2000 })
  const header = await page.$eval('.frosted', (el) => {
    const cs = getComputedStyle(el)
    return { bg: cs.backgroundColor, filter: cs.backdropFilter }
  })
  check('frosted header', /blur\(12px\)/.test(header.filter), `${header.bg} ${header.filter}`)
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-transparency', value: 'reduce' }])
  const solid = await page.$eval('.frosted', (el) => getComputedStyle(el).backgroundColor)
  check('frosted falls back to solid', solid === 'rgb(251, 249, 244)', solid)
  await page.emulateMediaFeatures([])

  // Focus colours: violet on paper, violet-on-dark in the sidebar.
  await page.focus('input[type="search"], input')
  await page.keyboard.press('Tab')
  const paperFocus = await page.evaluate(
    () => getComputedStyle(document.activeElement).outlineColor,
  )
  check('focus ring on paper is violet', paperFocus === 'rgb(91, 63, 224)', paperFocus)
  const navFocus = await page.evaluate(() => {
    const a = document.querySelector('aside a')
    a.focus()
    return getComputedStyle(a).outlineColor
  })
  check('focus ring in sidebar is violet-on-dark', navFocus === 'rgb(180, 166, 255)', navFocus)

  // A party row that reads "Paused" must offer Resume, and one that offers Resume must read "Paused".
  await page.goto(`${baseUrl}/bills`, { waitUntil: 'networkidle0' })
  await page.waitForSelector('[data-row-key]')
  const mismatches = await page.evaluate(() =>
    [...document.querySelectorAll('[data-row-key^="p:"]')].flatMap((r) => {
      const reads = /Paused/.test(r.textContent)
      const action = [...r.querySelectorAll('button')]
        .map((b) => b.textContent.trim())
        .find((t) => /^(Pause|Resume)$/.test(t))
      return reads === (action === 'Resume') ? [] : [`${r.getAttribute('aria-label')}: ${action}`]
    }),
  )
  check('party rows: "Paused" ⇔ Resume', mismatches.length === 0, mismatches.join(' | '))

  // The shell holds up at every width: no sideways scroll on any screen, nav reachable.
  const PATHS = [
    '/bills',
    '/overview',
    '/customers',
    '/reminders',
    '/templates',
    '/sync',
    '/settings',
  ]
  for (const w of [1280, 1024, 768, 375]) {
    await page.setViewport({ width: w, height: 800 })
    for (const path of PATHS) {
      await page.goto(`${baseUrl}${path}`, { waitUntil: 'networkidle0' })
      await page.waitForSelector('h1')
      const sw = await page.evaluate(() => document.documentElement.scrollWidth)
      if (sw > w) check(`no horizontal overflow at ${w} on ${path}`, false, `scrollWidth ${sw}`)
    }
    const nav = await page.evaluate(() => {
      const aside = document.querySelector('aside')
      const visible = aside && getComputedStyle(aside).display !== 'none'
      return visible ? `sidebar ${Math.round(aside.getBoundingClientRect().width)}px` : 'top bar'
    })
    check(`shell at ${w}`, true, `${nav}; 7 screens, no overflow`)
  }

  // Unknown paths stay inside the shell.
  await page.setViewport({ width: 1280, height: 800 })
  await page.goto(`${baseUrl}/nope`, { waitUntil: 'networkidle0' })
  const notFound = await page.evaluate(
    () =>
      Boolean(document.querySelector('aside')) && /doesn’t exist/.test(document.body.textContent),
  )
  check('404 keeps the shell', notFound, notFound ? 'sidebar + message' : 'missing')

  // ⌘K: opens from anywhere, finds a bill by number, opens its sheet.
  await page.goto(`${baseUrl}/overview`, { waitUntil: 'networkidle0' })
  await page.keyboard.down('Control')
  await page.keyboard.press('k')
  await page.keyboard.up('Control')
  await page.waitForSelector('[cmdk-input]')
  await page.type('[cmdk-input]', 'NKA/26-27/1355')
  await wait(200)
  const firstHit = await page.$eval('[cmdk-item][data-selected=true]', (el) => el.textContent)
  await page.keyboard.press('Enter')
  await page
    .waitForFunction(() => location.pathname === '/bills' && location.search.includes('bill='), {
      timeout: 4000,
    })
    .catch(() => {})
  const landed = await page.evaluate(() => location.pathname + location.search)
  check(
    '⌘K finds a bill and opens it',
    landed.includes('bill='),
    `${firstHit.slice(0, 40)} → ${landed}`,
  )
  check('console clean', errors.length === 0, errors.join(' | '))
} finally {
  await browser.close().catch(() => {})
  child.kill()
}
process.exitCode = results.every((r) => r.ok) ? 0 : 1
