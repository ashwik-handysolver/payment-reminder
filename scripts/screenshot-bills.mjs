// Captures the Outstanding bills page for design review at 1440 and 1024 wide.
// Usage: node scripts/screenshot-bills.mjs <outDir> [baseUrl]
// Same browser setup as screenshot-design.mjs (local Edge/Chrome via puppeteer-core).
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import puppeteer from 'puppeteer-core'

const outDir = resolve(process.argv[2] ?? 'docs/design-review/bills')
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
const profile = resolve(tmpdir(), `bills-shots-${process.pid}`)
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

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function open(page, path) {
  await page.goto(`${baseUrl}${path}`, { waitUntil: 'networkidle0' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForSelector('[data-row-key]')
  await wait(400)
}

const browser = await connect()
try {
  const page = await browser.newPage()
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])

  for (const width of [1440, 1024]) {
    await page.setViewport({ width, height: 900, deviceScaleFactor: 2 })

    // 1. Above the fold, as a user lands.
    await open(page, '/bills')
    await page.screenshot({ path: `${outDir}/${width}-01-viewport.png` })

    // 2. Full page with two parties expanded and a row hovered.
    const keys = await page.$$eval('[data-row-key^="p:"]', (els) =>
      els.slice(1, 3).map((el) => el.dataset.rowKey.slice(2)),
    )
    await open(page, `/bills?open=${keys.join(',')}`)
    const hoverRow = await page.$('[data-row-key^="b:"]')
    await hoverRow?.hover()
    await wait(250)
    await page.screenshot({ path: `${outDir}/${width}-02-expanded-full.png`, fullPage: true })

    // 3. Selection mode with the floating bulk bar.
    const boxes = await page.$$('[data-row-key^="p:"] [role="checkbox"]')
    for (const b of boxes.slice(3, 5)) await b.click()
    await page.mouse.move(5, 5)
    await wait(300)
    await page.screenshot({ path: `${outDir}/${width}-03-selection.png` })

    // 4. Flat list sorted by amount.
    await open(page, '/bills?group=bill&sort=-amount')
    await page.screenshot({ path: `${outDir}/${width}-04-by-bill.png` })

    // 5. Detail sheet.
    const billId = await page.$eval('[data-row-key^="b:"]', (el) => el.dataset.rowKey.slice(2))
    await open(page, `/bills?group=bill&sort=-amount&bill=${billId}`)
    await wait(300)
    await page.screenshot({ path: `${outDir}/${width}-05-sheet.png` })

    // 6. Ageing filter with no matches for a search: the filtered empty state.
    await page.goto(`${baseUrl}/bills?age=overdue_10_24&q=zzz`, { waitUntil: 'networkidle0' })
    await wait(600)
    await page.screenshot({ path: `${outDir}/${width}-06-filtered-empty.png` })
  }
  console.log(`Saved to ${outDir}`)
} finally {
  await browser.close().catch(() => {})
  child.kill()
}
