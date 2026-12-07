// Captures one PNG per /design section (plus the viewport) for design reviews.
// Usage: node scripts/screenshot-design.mjs <outDir> [baseUrl]
// Drives the locally installed Edge or Chrome via puppeteer-core (no browser download).
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import puppeteer from 'puppeteer-core'

const outDir = resolve(process.argv[2] ?? 'docs/design-review/current')
const baseUrl = process.argv[3] ?? 'http://localhost:5173'
const port = 9300 + (process.pid % 500)

const candidates = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].filter(Boolean)
const executablePath = candidates.find((p) => existsSync(p))
if (!executablePath) throw new Error('No Edge/Chrome found. Set BROWSER_PATH.')

mkdirSync(outDir, { recursive: true })
// A private profile stops Edge handing off to an already-running instance.
const profile = resolve(tmpdir(), `design-shots-${process.pid}`)
const child = spawn(
  executablePath,
  [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--hide-scrollbars',
    'about:blank',
  ],
  { stdio: 'ignore' },
)

async function connect() {
  for (let attempt = 0; attempt < 40; attempt++) {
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

const browser = await connect()
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await page.goto(`${baseUrl}/design`, { waitUntil: 'networkidle0' })
  await page.evaluate(() => document.fonts.ready)
  // Sticky section titles would be captured mid-scroll; pin them for stable shots.
  await page.addStyleTag({ content: 'section [class*="sticky"]{position:static!important}' })
  await new Promise((r) => setTimeout(r, 300))

  await page.screenshot({ path: `${outDir}/00-viewport.png` })

  const ids = await page.$$eval('main section[id]', (els) => els.map((el) => el.id))
  let i = 1
  for (const id of ids) {
    const el = await page.$(`section#${id}`)
    if (!el) continue
    await el.scrollIntoView()
    await new Promise((r) => setTimeout(r, 200))
    await el.screenshot({ path: `${outDir}/${String(i).padStart(2, '0')}-${id}.png` })
    // Extra state: ageing bar with one bucket selected (and the table it filters).
    const legend = id === 'summary' ? await el.$('[role="group"] button:nth-child(4)') : null
    if (legend) {
      await legend.click()
      await new Promise((r) => setTimeout(r, 300))
      await el.screenshot({ path: `${outDir}/${String(i).padStart(2, '0')}b-${id}-selected.png` })
      const table = await page.$('section#table')
      if (table) {
        await table.scrollIntoView()
        await table.screenshot({
          path: `${outDir}/${String(i).padStart(2, '0')}c-table-filtered.png`,
        })
      }
      await legend.click()
      await new Promise((r) => setTimeout(r, 200))
    }
    i++
  }
  console.log(`Saved ${i - 1} sections + viewport to ${outDir}`)
} finally {
  await browser.close().catch(() => undefined)
  child.kill()
  setTimeout(() => rmSync(profile, { recursive: true, force: true }), 500)
}
