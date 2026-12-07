// Profiles opening the bill sheet: total time, long tasks, and the hottest functions.
// Usage: node scripts/profile-sheet.mjs [baseUrl]
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import puppeteer from 'puppeteer-core'

const baseUrl = process.argv[2] ?? 'http://localhost:4173'
const port = 9950 + (process.pid % 40)
const exe = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find((p) => existsSync(p))
const child = spawn(
  exe,
  [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${resolve(tmpdir(), `profile-sheet-${process.pid}`)}`,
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
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900 })
  await page.goto(`${baseUrl}/bills?group=bill`, { waitUntil: 'networkidle0' })
  await page.waitForSelector('[data-row-key]')
  await wait(500)
  const rows = await page.$$eval('[data-row-key]', (r) => r.length)
  if (process.env.NO_PUSHBACK) {
    await page.evaluate(() => document.querySelector('.pushback')?.classList.remove('pushback'))
    console.log('(push-back disabled)')
  }
  const cdp = await page.createCDPSession()
  await cdp.send('Profiler.enable')
  await cdp.send('Profiler.setSamplingInterval', { interval: 100 })
  await cdp.send('Profiler.start')
  const ms = await page.evaluate(async () => {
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
  const { profile } = await cdp.send('Profiler.stop')
  console.log(`rows ${String(rows)}, click to sheet: ${String(ms)}ms (in-page, no harness)`)
  const self = new Map()
  const dt = profile.timeDeltas
  profile.samples.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + (dt[i] ?? 0)))
  const byFn = new Map()
  for (const node of profile.nodes) {
    const { functionName, url, lineNumber } = node.callFrame
    const key = `${functionName || '(anon)'} ${url.split('/').pop()}:${String(lineNumber)}`
    byFn.set(key, (byFn.get(key) ?? 0) + (self.get(node.id) ?? 0))
  }
  ;[...byFn.entries()]
    .filter(([k]) => !k.startsWith('(idle)') && !k.startsWith('(program)'))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .forEach(([k, us]) => console.log(`${(us / 1000).toFixed(1).padStart(7)}ms  ${k}`))
} finally {
  await browser.close().catch(() => {})
  child.kill()
}
