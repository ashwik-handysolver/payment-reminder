// Stage 1: bill sheets that show each seeded reminder state (failed, superseded, missing
// contact, sent this morning) at 1440px.
// Usage: node scripts/screenshot-stage1.mjs [outDir] [baseUrl]
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import puppeteer from 'puppeteer-core'

const outDir = resolve(process.argv[2] ?? 'docs/design-review/stage-1')
const baseUrl = process.argv[3] ?? 'http://localhost:5173'
const port = 9700 + (process.pid % 90)
const exe = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find((p) => existsSync(p))
mkdirSync(outDir, { recursive: true })
const child = spawn(
  exe,
  [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${resolve(tmpdir(), `stage1-${process.pid}`)}`,
    '--hide-scrollbars',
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

/** Party, and the row text that picks the bill. */
const SHEETS = [
  ['failed', 'Annapurna Foods', '26d overdue'],
  ['superseded-late-import', 'Agarwal Distributors', '28d overdue'],
  ['superseded-after-pause', 'Saraswati Book Depot', '30d overdue'],
  ['missing-contact', 'Gupta General Stores', '30d overdue'],
  ['sent-this-morning', 'Rajdhani Wholesale', '25d overdue'],
  ['paused-customer', 'Mahalaxmi Agencies', ''],
]

try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900 })
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  for (const [id, party, match] of SHEETS) {
    await page.goto(`${baseUrl}/bills?group=bill&q=${encodeURIComponent(party)}`, {
      waitUntil: 'networkidle0',
    })
    await page.waitForSelector('[data-row-key^="b:"]')
    const found = await page.evaluate((m) => {
      const row = [...document.querySelectorAll('[data-row-key^="b:"]')].find((r) =>
        r.textContent.includes(m),
      )
      row?.click()
      return Boolean(row)
    }, match)
    if (!found) {
      console.log(`MISSING ${id}: no ${party} row with "${match}"`)
      continue
    }
    await page.waitForSelector('[data-modal-surface][data-state="open"]')
    await wait(400)
    await page.screenshot({ path: `${outDir}/sheet-${id}.png` })
    console.log(`ok ${id}`)
  }
} finally {
  await browser.close().catch(() => {})
  child.kill()
}
