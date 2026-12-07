// Builds docs/design-review/index.html: before/after screenshots side by side with the
// audit verdict per section. Images are inlined so the file opens anywhere on its own.
// Usage: node scripts/build-design-review.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve('docs/design-review')
const inline = (dir, file) =>
  `data:image/png;base64,${readFileSync(resolve(root, dir, file)).toString('base64')}`
const find = (dir, id) => readdirSync(resolve(root, dir)).find((f) => f.endsWith(`-${id}.png`))

/** [title, beforeId, afterIds[], verdict, what changed, second-pass fixes, shadcn check] */
const SECTIONS = [
  [
    'Page shell and header',
    'viewport',
    ['viewport'],
    'Pass',
    'Sidebar anchored to the viewport edge, full height, right hairline; active item marked by an accent rule on the edge. Title 60px Instrument Serif (was 35px), so it now clearly outranks section headings (22px Geist 500, was 24px 600).',
    '—',
    'No: an edge-anchored rail, a 60px serif title and generous canvas read as an editorial ledger, not a docs template.',
  ],
  [
    'Colour',
    'colour',
    ['colour'],
    'Pass',
    'Card grid replaced by continuous chip strips (touching swatches, 8px radius on the strip ends only, labels on the canvas). New severity steps: amber → orange → burnt sienna → oxblood, separate from destructive red. Badge contrast table without the outer box.',
    'Long token names were cut off with "…" in narrow chips; they now wrap. Near-canvas chips (canvas, surface, hover, sunken) carry a 1px inset hairline, the one deliberate exception, or they would be invisible on the page.',
    'No: chip strips and a live-measured contrast table are not a shadcn pattern.',
  ],
  [
    'Typography',
    'type',
    ['type'],
    'Pass',
    'Rebuilt as role-based rows (hero, page title, empty headline, section heading, KPI figure, dialog title, lead, body, small, micro-label, identifier) with full-width hairlines and no box. Money is Geist Sans tabular; mono only for identifiers.',
    'Spec column widened so "+0.06em" no longer wraps mid-spec.',
    'No.',
  ],
  [
    'Spacing, radius, elevation',
    'space',
    ['space'],
    'Pass',
    'Scale shown bare on the canvas. Radius shapes are filled, not bordered. Shadow tiles are the only surfaces on the page.',
    '—',
    'No.',
  ],
  [
    'Motion',
    'motion',
    ['motion'],
    'Pass',
    'Duration tokens as hairline rows; page-entry and count-up demos sit on the canvas.',
    'A second micro-label inside the page-entry demo stacked under the eyebrow; removed. The rows overflowed the page by 14px at 1024px; columns now shrink.',
    'No.',
  ],
  [
    'Buttons',
    'buttons',
    ['buttons'],
    'Pass',
    'Disabled: 45% opacity on fill and label, not-allowed cursor, hover suppressed (hover styles are scoped to not-disabled). Shown next to the enabled version so the difference is obvious. Loading keeps the dimmed label beside the spinner ("Syncing…"), width held.',
    '—',
    'Low risk: buttons are buttons. The colour of the primary (ledger green) and the labelled disabled comparison are specific to this system.',
  ],
  [
    'Form controls',
    'forms',
    ['forms'],
    'Pass',
    'Boxes removed; groups sit on the canvas under micro-label eyebrows. SMS removed from the channel control.',
    'The invalid input border still used the old severity red; now uses --danger. Field errors and the destructive menu item also moved to --danger.',
    'No.',
  ],
  [
    'Status badges',
    'badges',
    ['badges'],
    'Pass',
    'Hairline rows instead of four bordered cards. Days overdue now steps through four distinct hues; "Failed" and "Rejected" use the danger hue. Stray "Small" badge removed. Badge text is 13px.',
    '—',
    'No.',
  ],
  [
    'Money, dates, phone',
    'formatting',
    ['formatting'],
    'Pass',
    'Outer box removed. Money, dates and phones are Geist Sans tabular; bill number row added to show mono is for identifiers only.',
    '—',
    'No.',
  ],
  [
    'Menus and tooltips',
    'menus',
    ['menus'],
    'Pass',
    'Box removed. Destructive item uses --danger, not the severity red.',
    '—',
    'Low risk: menus are a standard primitive.',
  ],
  [
    'Stat cards → KPI band and ageing bar',
    'stats',
    ['summary', 'summary-selected', 'table-filtered'],
    'Pass',
    'Card grid replaced by one KPI band (one surface, hairline cells, micro-label, 28px Geist 500 tabular figure, meta line). Five bucket cards replaced by a 12px stacked ageing bar with legends; segments and legends toggle a filter on the data table below (aria-pressed). Selected: other segments fade to 30%, the legend gets an ink rule.',
    'Legends were offset about 180px right (measured against the page, not the bar). Fixed. The "Overdue" meta wrapped to two lines; shortened.',
    'No: a ledger strip and a proportional ageing bar replace the "row of KPI cards" that marks a generated dashboard.',
  ],
  [
    'Data table',
    'table',
    ['table'],
    'Pass',
    'Bill numbers in mono, amounts and dates in tabular sans. Driven by the ageing bar (see above); the table’s Reset clears the bar.',
    'The Status column was clipped at 1440px in the narrower right column. Channels is now hidden by default (Status already says "Missing contact").',
    'Partly. A bordered table with a search toolbar is a universal pattern, and the frame stays because it is interactive. What sets it apart is what drives it: the ageing bar and KPI band above it on the real Bills page. Kept as is.',
  ],
  [
    'Empty and error states',
    'states',
    ['states'],
    'Pass',
    'No cards and no icon tiles: 20px muted icon, 28px serif headline, one line, one action, centred. Error state uses the danger colour on the icon stroke only. Single hairlines between the three examples.',
    '"No matching bills" wrapped to two lines; now "No bills match". Filtered body copy cut to one line.',
    'No: the serif headline is the signature move here.',
  ],
  [
    'Sheet and dialogs',
    'overlays',
    ['overlays'],
    'Pass',
    'Trigger groups on the canvas. Dialog and sheet titles moved from 600 to 500 weight; sheet title uses mono for the bill number.',
    '—',
    'Low risk: overlays keep their border and shadow because they float.',
  ],
  [
    'Toasts',
    'toasts',
    ['toasts'],
    'Pass',
    'Box removed. Error toast icon uses --danger; copy uses the brief’s exact "Tally not reachable".',
    '—',
    'Low risk.',
  ],
]

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const img = (dir, id, label) => {
  const f = find(dir, id)
  return f
    ? `<figure><figcaption>${label}</figcaption><img src="${inline(dir, f)}" alt="${label}: ${id}"></figure>`
    : ''
}

const body = SECTIONS.map(([title, beforeId, afterIds, verdict, changed, fixes, shadcn]) => {
  const before = img('before', beforeId, 'Before')
  const afters = afterIds
    .map((id, i) =>
      img(
        'after',
        id,
        i === 0
          ? 'After'
          : id.includes('selected')
            ? 'After · bucket selected'
            : 'After · table filtered by the bar',
      ),
    )
    .join('')
  return `<section>
  <header><h2>${esc(title)}</h2><span class="verdict ${verdict === 'Pass' ? 'pass' : 'fail'}">${verdict}</span></header>
  <dl>
    <dt>What changed</dt><dd>${esc(changed)}</dd>
    <dt>Fixed in the re-audit</dt><dd>${esc(fixes)}</dd>
    <dt>Mistaken for shadcn docs or an AI dashboard?</dt><dd>${esc(shadcn)}</dd>
  </dl>
  <div class="pair">${before}<div class="stack">${afters}</div></div>
</section>`
}).join('\n')

const html = `<!doctype html>
<html lang="en-IN"><head><meta charset="utf-8"><title>Design system revision · before and after</title>
<style>
  :root{--canvas:#FAFAF7;--ink:#111;--muted:#6B6B6B;--border:#E8E6E1;--accent:#1F5E45;--danger:#9B1C1C}
  *{box-sizing:border-box} body{margin:0;background:var(--canvas);color:var(--ink);font:14px/1.55 system-ui,'Segoe UI',sans-serif}
  main{max-width:1680px;margin:0 auto;padding:56px 40px}
  h1{font:400 48px/1.05 Georgia,serif;letter-spacing:-.01em;margin:0 0 12px}
  .lead{color:var(--muted);max-width:70ch;margin:0 0 40px}
  section{border-top:1px solid var(--border);padding:40px 0}
  section header{display:flex;align-items:baseline;gap:16px}
  h2{font-size:22px;font-weight:500;margin:0;letter-spacing:-.01em}
  .verdict{font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;padding:2px 8px;border-radius:4px}
  .pass{background:#E8F0EB;color:var(--accent)} .fail{background:#FBE7E5;color:var(--danger)}
  dl{display:grid;grid-template-columns:16rem 1fr;gap:6px 24px;margin:16px 0 24px;max-width:1200px}
  dt{color:var(--muted)} dd{margin:0}
  .pair{display:grid;grid-template-columns:1fr 1fr;gap:24px;align-items:start}
  .stack{display:flex;flex-direction:column;gap:24px}
  figure{margin:0} figcaption{font-size:11px;font-weight:500;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin-bottom:8px}
  img{width:100%;height:auto;display:block;border:1px solid var(--border);border-radius:6px;background:#fff}
</style></head>
<body><main>
<h1>Design system revision</h1>
<p class="lead">Before and after for every section of /design, captured at 1440 × 900 with reduced motion. Audit: the 10-point design audit plus the shadcn / AI-dashboard check, per section.</p>
${body}
</main></body></html>`

if (!existsSync(resolve(root, 'before'))) throw new Error('Run screenshot-design.mjs first')
writeFileSync(resolve(root, 'index.html'), html)
console.log('Wrote', resolve(root, 'index.html'))
