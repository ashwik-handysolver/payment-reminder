// Outstanding bills v2: sections, 4-cell KPI band, sidebar footer, frosted sticky header,
// accessible track nodes. Screenshots at 1920x1080 and 1440x900, plus a few checks.
// Usage: node scripts/screenshot-bills-v2.mjs [outDir] [baseUrl]
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import puppeteer from 'puppeteer-core'

const outDir = resolve(process.argv[2] ?? 'docs/design-review/bills-v2')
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
    `--user-data-dir=${resolve(tmpdir(), `billsv2-${process.pid}`)}`,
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

const report = {}
try {
  const page = await browser.newPage()
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  for (const [w, h] of [
    [1920, 1080],
    [1440, 900],
  ]) {
    await page.setViewport({ width: w, height: h })
    await page.goto(`${baseUrl}/bills`, { waitUntil: 'networkidle0' })
    await page.waitForSelector('[data-row-key^="p:"]')
    await wait(400)
    await page.screenshot({ path: `${outDir}/bills-${w}.png` })
    report[w] = await page.evaluate((vh) => {
      const rows = [...document.querySelectorAll('[data-row-key^="p:"],[data-row-key^="b:"]')]
      const main = document.querySelector('main > div').getBoundingClientRect()
      const aside = document.querySelector('aside').getBoundingClientRect()
      const title = getComputedStyle(document.querySelector('h1')).fontSize
      return {
        rowsAboveFold: rows.filter((r) => r.getBoundingClientRect().bottom <= vh).length,
        sections: [...document.querySelectorAll('[data-section] h2')].map((h) => h.textContent),
        contentOffsetFromSidebar: Math.round(
          main.left +
            parseFloat(getComputedStyle(document.querySelector('main > div')).paddingLeft) -
            aside.right,
        ),
        tableWidth: Math.round(
          document.querySelector('[role=treegrid]').getBoundingClientRect().width,
        ),
        titleSize: title,
        kpis: [...document.querySelectorAll('dl dt')].map((d) => d.textContent),
      }
    }, h)
  }

  // 1920: scroll so the header pins (frosted), and focus a track node.
  await page.setViewport({ width: 1920, height: 1080 })
  await page.goto(`${baseUrl}/bills`, { waitUntil: 'networkidle0' })
  await page.waitForSelector('[data-row-key^="p:"]')
  await page.evaluate(() => window.scrollTo(0, 620))
  await wait(400)
  report.stuckHeaderFrosted = await page.evaluate(() =>
    document.querySelector('[role=treegrid] [role=rowgroup]').classList.contains('frosted'),
  )
  report.condensed = await page.evaluate(() => {
    const bar = document.querySelector('[aria-label$="condensed header"]')
    if (!bar) return null
    const b = bar.getBoundingClientRect()
    const cs = getComputedStyle(bar)
    const head = document.querySelector('[role=treegrid] [role=rowgroup]').getBoundingClientRect()
    const title = bar.querySelector('span')
    return {
      height: b.height,
      top: b.top,
      bg: cs.backgroundColor,
      blur: cs.backdropFilter,
      hairline: cs.borderBottomWidth,
      titleFont: `${getComputedStyle(title).fontSize}/${getComputedStyle(title).fontWeight}`,
      tableHeaderTop: head.top,
    }
  })
  await page.screenshot({ path: `${outDir}/bills-1920-scrolled.png` })

  // Back to the top: the bar goes away.
  await page.evaluate(() => window.scrollTo(0, 0))
  await wait(400)
  report.condensedGoneAtTop = (await page.$('[aria-label$="condensed header"]')) === null

  // View menu.
  await page.click('button ::-p-text(View)')
  await wait(300)
  await page.screenshot({
    path: `${outDir}/bills-1920-view-menu.png`,
    clip: { x: 1200, y: 300, width: 720, height: 560 },
  })
  await page.keyboard.press('Escape')

  // Last page of the pagination.
  report.pagination = await page.evaluate(
    () => document.querySelector('nav[aria-label=Pages]')?.textContent,
  )

  await page.evaluate(() => window.scrollTo(0, 0))
  await page.focus('[data-row-key^="p:"][tabindex="0"]')
  await page.keyboard.press('Tab')
  await wait(200)
  report.focusedNode = await page.evaluate(() => {
    const el = document.activeElement
    const r = el.getBoundingClientRect()
    return { label: el.getAttribute('aria-label'), size: `${r.width}x${r.height}` }
  })
  report.sampleLabels = await page.evaluate(() =>
    [
      ...new Set(
        [...document.querySelectorAll('[role=group] button[aria-label]')].map((b) =>
          b.getAttribute('aria-label'),
        ),
      ),
    ].slice(0, 8),
  )
  await page.screenshot({
    path: `${outDir}/bills-1920-node-focus.png`,
    clip: { x: 0, y: 0, width: 1920, height: 1080 },
  })

  // Needs attention filter.
  await page.click('button[aria-pressed]')
  await wait(400)
  report.attention = await page.evaluate(() => ({
    url: location.search,
    sections: [...document.querySelectorAll('[data-section] h2')].map((h) => h.textContent),
    parties: document.querySelectorAll('[data-row-key^="p:"]').length,
  }))
  await page.screenshot({ path: `${outDir}/bills-1920-attention.png` })

  // Flat list: 132 bills over three pages.
  await page.goto(`${baseUrl}/bills?group=bill&page=2`, { waitUntil: 'networkidle0' })
  await page.waitForSelector('nav[aria-label=Pages]')
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await wait(400)
  report.flatPagination = await page.evaluate(() => ({
    text: document.querySelector('nav[aria-label=Pages]').textContent,
    rows: document.querySelectorAll('[data-row-key^="b:"]').length,
  }))
  await page.screenshot({ path: `${outDir}/bills-1920-flat-page2.png` })

  // Sidebar footer menu at 1440.
  await page.setViewport({ width: 1440, height: 900 })
  await page.goto(`${baseUrl}/bills`, { waitUntil: 'networkidle0' })
  await page.click('aside [aria-label$="Account menu"]')
  await wait(300)
  await page.screenshot({ path: `${outDir}/bills-1440-account-menu.png` })
} finally {
  await browser?.disconnect()
  child.kill()
}
console.log(JSON.stringify(report, null, 2))
