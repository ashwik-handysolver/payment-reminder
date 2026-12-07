// Stage 4: the Customers screen end to end, without screenshots.
// Usage: node scripts/check-customers.mjs [baseUrl]
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import puppeteer from 'puppeteer-core'

const baseUrl = process.argv[2] ?? 'http://localhost:4173'
const port = 9700 + (process.pid % 90)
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
    `--user-data-dir=${resolve(tmpdir(), `cust-${process.pid}`)}`,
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
  results.push(ok)
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}
const errors = []
const rowFor = (name) =>
  `xpath///table//tr[.//td[normalize-space()="${name}"] or .//span[normalize-space()="${name}"]]`
const status = (page, name) =>
  page.evaluate((n) => {
    const row = [...document.querySelectorAll('table tbody tr')].find((r) =>
      r.textContent.includes(n),
    )
    return row ? row.textContent : null
  }, name)

try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900 })
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

  await page.goto(`${baseUrl}/customers`, { waitUntil: 'networkidle0' })
  await page.waitForSelector('table tbody tr td')
  const info = await page.evaluate(() => ({
    rows: document.querySelectorAll('table tbody tr').length,
    headers: [...document.querySelectorAll('table thead th')]
      .map((t) => t.textContent.trim())
      .filter(Boolean),
    pager: document.body.textContent.match(/\d+–\d+ of \d+ customers/)?.[0] ?? null,
  }))
  check(
    'list shows columns and pages',
    info.rows === 25 && info.pager !== null,
    `${info.rows} rows; ${info.pager}; ${info.headers.join(' | ')}`,
  )

  // Search narrows the list.
  await page.type('input[type=search]', 'Gupta')
  await wait(300)
  const found = await page.evaluate(() => document.querySelectorAll('table tbody tr').length)
  check('search narrows the list', found === 1, `${found} row`)

  // Open the sheet; edit contacts for a contactless customer.
  const gupta = await page.$(rowFor('Gupta General Stores'))
  await gupta.click()
  await page.waitForFunction(() => location.search.includes('customer='))
  await page.waitForSelector('[role=dialog]')
  const missing = await page.evaluate(() =>
    document.querySelector('[role=dialog]').textContent.includes('Missing contact'),
  )
  check('sheet flags missing contact', missing)
  await page.click('[role=dialog] button ::-p-text(Edit contacts)')
  await page.type('[role=dialog] input[inputmode=tel]', '98765 43210')
  // A mobile alone isn't enough: WhatsApp also needs the customer's opt-in.
  await page.click('[role=dialog] [role=switch]')
  await page.click('[role=dialog] button[type=submit]')
  await wait(600)
  const saved = await page.evaluate(() => document.querySelector('[role=dialog]').textContent)
  check(
    'contact edit saves (optimistic)',
    saved.includes('+91 98765 43210') && !saved.includes('Missing contact'),
    saved.match(/\+91[\d ]+/)?.[0] ?? 'no phone',
  )
  await page.keyboard.press('Escape')
  await wait(300)

  // Pause a customer from the sheet, then Undo from the toast.
  await page.goto(`${baseUrl}/customers?q=`, { waitUntil: 'networkidle0' })
  await page.waitForSelector('table tbody tr td')
  await page.type('input[type=search]', 'Annapurna')
  await wait(300)
  await (await page.$(rowFor('Annapurna Foods'))).click()
  await page.waitForSelector('[role=dialog]')
  await page.click('[role=dialog] button ::-p-text(Pause customer)')
  await page.waitForSelector('[role=dialog] form')
  const explains = await page.evaluate(() =>
    document.querySelector('[role=dialog] form').textContent.includes('overrides each bill'),
  )
  check('pause dialog explains the override', explains)
  await page.click('[role=dialog] form button[type=submit]')
  await wait(150)
  const optimistic = await page.evaluate(() =>
    document.querySelector('[role=dialog]')?.textContent.includes('for every bill'),
  )
  check('customer pause shows at once and says it overrides bills', Boolean(optimistic))
  await page.waitForSelector('[data-sonner-toast] button ::-p-text(Undo)', { timeout: 3000 })
  const cover = await page.evaluate(() => {
    const b = [...document.querySelectorAll('[data-sonner-toast] button')].find(
      (x) => x.textContent === 'Undo',
    )
    const r = b.getBoundingClientRect()
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    const t = document.querySelector('[data-sonner-toaster]')
    return {
      top: top ? `${top.tagName}.${String(top.className).slice(0, 80)}` : null,
      toaster: getComputedStyle(t).zIndex + ' ' + getComputedStyle(t).pointerEvents,
      body: getComputedStyle(document.body).pointerEvents,
      rect: [Math.round(r.x), Math.round(r.y)],
    }
  })
  if (!cover.top?.startsWith('BUTTON')) console.log('DEBUG undo covered:', JSON.stringify(cover))
  await page.click('[data-sonner-toast] button ::-p-text(Undo)')
  await wait(900)
  const undone = await page.evaluate(
    () => !document.querySelector('[role=dialog]')?.textContent.includes('for every bill'),
  )
  check('Undo in the toast restores it', undone)
  await page.keyboard.press('Escape')
  await wait(300)

  // Bulk: select two customers, pause, both read paused.
  await page.goto(`${baseUrl}/customers`, { waitUntil: 'networkidle0' })
  await page.waitForSelector('table tbody tr td')
  const boxes = await page.$$('table tbody tr [role=checkbox]')
  await boxes[0].click()
  await boxes[1].click()
  const names = await page.evaluate(() =>
    [...document.querySelectorAll('table tbody tr')]
      .slice(0, 2)
      .map((r) => r.querySelectorAll('td')[1].textContent.trim()),
  )
  await page.click('button ::-p-text(Pause)')
  await page.waitForSelector('[role=dialog] form')
  await page.click('[role=dialog] form button[type=submit]')
  await wait(900)
  const bulk = await Promise.all(names.map((n) => status(page, n)))
  check(
    'bulk pause from the table',
    bulk.every((t) => t?.includes('all bills')),
    names.join(', '),
  )

  // The override shows on Outstanding bills too.
  // In-app navigation: the demo database lives in memory, so a reload would reset it.
  await page.click('aside a[href="/bills"]')
  await page.waitForSelector('[data-row-key^="p:"]')
  await page.type('input[type=search]', names[0])
  await wait(400)
  await page.waitForSelector('[data-row-key^="p:"]')
  const billRow = await page.$eval('[data-row-key^="p:"]', (r) => r.textContent)
  check(
    'bills of a paused customer read paused in the ledger',
    /Paused/.test(billRow),
    billRow.slice(0, 60),
  )

  check('console clean', errors.length === 0, errors.join(' | '))
} finally {
  await browser.close().catch(() => {})
  child.kill()
}
process.exitCode = results.every(Boolean) ? 0 : 1
