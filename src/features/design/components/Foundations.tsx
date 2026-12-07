// The old UI face, loaded only here for the before/after specimen.
import '@fontsource-variable/geist/wght.css'

import { motion } from 'framer-motion'
import { Check, RotateCcw, X } from 'lucide-react'
import { type ReactNode, useState } from 'react'

import { HeroAmount, Money, Status, type StatusTone } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { pageVariants } from '@/lib/motion'

import { contrastRatio, readToken } from '../contrast'
import { Group, Rows, Section } from './Section'

/* ── Colour ─────────────────────────────────────────────────────────── */

interface Chip {
  name: string
  token: string
  note?: string
}

/** Swatches touching edge to edge; only the strip's ends are rounded. */
function ChipStrip({ chips }: { chips: Chip[] }) {
  const canvas = readToken('--canvas')
  return (
    <div className="flex">
      {chips.map((chip, i) => {
        const hex = readToken(chip.token)
        // Near-canvas chips would vanish on the page; give those alone an inset hairline.
        const faint = contrastRatio(hex, canvas) < 1.08
        return (
          <div key={chip.token} className="flex min-w-0 flex-1 basis-0 flex-col">
            <div
              className={cn(
                'h-16',
                i === 0 && 'rounded-l-md',
                i === chips.length - 1 && 'rounded-r-md',
                faint && 'shadow-[inset_0_0_0_1px_var(--border)]',
              )}
              style={{ background: `var(${chip.token})` }}
            />
            <div className="flex flex-col gap-0.5 pt-3 pr-4">
              <span className="truncate text-sm font-medium text-ink">{chip.name}</span>
              <span className="font-mono text-xs [overflow-wrap:anywhere] text-ink-muted">
                {chip.token}
              </span>
              <span className="font-mono text-xs text-ink-muted">{hex.toUpperCase()}</span>
              {chip.note && <span className="text-xs text-ink-muted">{chip.note}</span>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function ContrastPill({ fg, bg }: { fg: string; bg: string }) {
  const ratio = contrastRatio(readToken(fg), readToken(bg))
  const pass = ratio >= 4.5
  return (
    <span
      className={cn(
        'figures inline-flex items-center gap-1 text-xs',
        pass ? 'text-success' : 'text-danger',
      )}
    >
      {pass ? <Check className="size-3.5" aria-hidden /> : <X className="size-3.5" aria-hidden />}
      {ratio.toFixed(1)}:1 {pass ? 'AA' : 'fails AA'}
    </span>
  )
}

const STATUS_ROWS: { tone: StatusTone; label: string; token: string; use: string }[] = [
  { tone: 'neutral', label: 'Due in 6 days', token: 'neutral', use: 'Not due, queued, skipped' },
  { tone: 'due', label: 'Due today', token: 'due', use: 'Amber · due today' },
  { tone: 'overdue', label: '4d overdue', token: 'overdue', use: 'Orange · 1–9 days' },
  { tone: 'late', label: '17d overdue', token: 'late', use: 'Burnt sienna · 10–24 days' },
  { tone: 'critical', label: '31d overdue', token: 'critical', use: 'Oxblood · 25+ days' },
  { tone: 'paused', label: 'Paused', token: 'paused', use: 'Reminders paused (slate)' },
  { tone: 'info', label: 'Sent', token: 'info', use: 'Sent, awaiting delivery' },
  { tone: 'success', label: 'Delivered', token: 'success', use: 'Paid, delivered, approved' },
  { tone: 'failed', label: 'Failed', token: 'failed', use: 'Failed, rejected (danger hue)' },
]

const FILLED = new Set<StatusTone>(['failed', 'critical'])

const BUDGET = [
  {
    share: 60,
    name: 'Paper',
    role: 'Canvas and content',
    token: '--canvas',
    text: 'text-ink',
  },
  {
    share: 30,
    name: 'Ledger forest',
    role: 'Structure and identity: sidebar, primary buttons, ink',
    token: '--forest-950',
    text: 'text-sidebar-ink',
  },
  {
    share: 10,
    name: 'Ultraviolet',
    role: 'Focus and selection only',
    token: '--accent',
    text: 'text-accent-fg',
  },
] as const

const VIOLET_USES = [
  'Focus rings (2px, offset 2px)',
  'Active nav marker and text',
  'Selected rows, segments, active filter',
  'Checkboxes and radios',
  'Inline links',
  'The count in the bulk bar',
]

/** Text pairs the UI actually uses, measured from the live tokens. */
const CORE_PAIRS: { name: string; fg: string; bg: string; use: string }[] = [
  { name: 'Ink on canvas', fg: '--ink', bg: '--canvas', use: 'Body text, page titles' },
  { name: 'Muted on canvas', fg: '--ink-muted', bg: '--canvas', use: 'Meta, help text' },
  {
    name: 'Muted on surface',
    fg: '--ink-muted',
    bg: '--surface',
    use: 'Sheets, dialogs, KPI cells',
  },
  { name: 'Muted on hover', fg: '--ink-muted', bg: '--surface-hover', use: 'Hovered row' },
  { name: 'Paper on forest 700', fg: '--primary-fg', bg: '--forest-700', use: 'Primary buttons' },
  { name: 'Sidebar ink', fg: '--sidebar-ink', bg: '--forest-950', use: 'Wordmark, nav hover' },
  {
    name: 'Sidebar muted',
    fg: '--sidebar-ink-muted',
    bg: '--forest-950',
    use: 'Nav items, group labels',
  },
  { name: 'Violet on canvas', fg: '--accent', bg: '--canvas', use: 'Links, bulk count' },
  { name: 'Violet on selected', fg: '--accent', bg: '--accent-subtle', use: 'Selected row text' },
  {
    name: 'Violet on forest',
    fg: '--accent-on-dark',
    bg: '--forest-950',
    use: 'Active nav item, focus in sidebar',
  },
  { name: 'White on violet', fg: '--accent-fg', bg: '--accent', use: 'Checkbox tick' },
]

export function ColourSection() {
  return (
    <Section
      id="colour"
      title="Colour"
      description="A strict 60-30-10: paper for the field, ledger forest for structure, ultraviolet for focus and selection only. Severity, status and danger colours sit outside that budget and only appear inside data. Colour never carries meaning on its own: every status also has a label."
    >
      <Group label="The budget, by area" bodyClassName="block">
        <div className="flex h-24 overflow-hidden rounded-md border border-border-strong">
          {BUDGET.map((b) => (
            <div
              key={b.token}
              className={cn('flex flex-col justify-end p-3', b.text)}
              style={{ flex: `${String(b.share)} 1 0`, background: `var(${b.token})` }}
            >
              <span className="figures text-xl font-medium">{b.share}%</span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex">
          {BUDGET.map((b) => (
            <div key={b.token} className="min-w-0 pr-4" style={{ flex: `${String(b.share)} 1 0` }}>
              <p className="truncate text-sm font-medium text-ink">{b.name}</p>
              <p className="text-xs text-ink-muted">{b.role}</p>
            </div>
          ))}
        </div>
      </Group>

      <Group label="60 · Paper" bodyClassName="block">
        <ChipStrip
          chips={[
            { name: 'Canvas', token: '--canvas', note: 'Page, with 3% grain' },
            { name: 'Surface', token: '--surface', note: 'Sheets, menus, inputs' },
            { name: 'Hover', token: '--surface-hover' },
            { name: 'Sunken', token: '--surface-sunken' },
            { name: 'Border', token: '--border' },
            { name: 'Border strong', token: '--border-strong' },
            { name: 'Muted ink', token: '--ink-muted' },
          ]}
        />
      </Group>
      <div className="flex flex-col gap-12">
        <Group label="30 · Ledger forest" bodyClassName="block">
          <ChipStrip
            chips={[
              { name: 'Forest 950', token: '--forest-950', note: 'Sidebar' },
              { name: 'Forest 700', token: '--forest-700', note: 'Primary buttons' },
              { name: 'Ink', token: '--ink', note: 'Text, titles' },
              { name: 'Sidebar ink', token: '--sidebar-ink' },
              { name: 'Sidebar muted', token: '--sidebar-ink-muted' },
            ]}
          />
        </Group>
        <Group label="10 · Ultraviolet" bodyClassName="block">
          <ChipStrip
            chips={[
              { name: 'Violet', token: '--accent', note: 'On paper' },
              { name: 'On dark', token: '--accent-on-dark', note: 'On forest' },
              { name: 'Selected', token: '--accent-subtle' },
            ]}
          />
          <ul className="mt-4 grid gap-x-6 gap-y-1 text-xs text-ink-muted sm:grid-cols-2">
            {VIOLET_USES.map((u) => (
              <li key={u} className="flex items-center gap-2">
                <span aria-hidden className="size-1 shrink-0 rounded-full bg-accent" />
                {u}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-muted">
            Never “do this”, “good” or “bad”. Primary buttons stay forest.
          </p>
        </Group>
      </div>

      <div className="flex flex-col gap-6 border-t border-dashed border-border-strong pt-8">
        <p className="micro-label">Data only, outside the 60-30-10 budget</p>
        <div className="grid gap-12 md:grid-cols-[5fr_3fr]">
          <Group label="Severity: ageing" bodyClassName="block">
            <ChipStrip
              chips={[
                { name: 'Not due', token: '--status-neutral-solid' },
                { name: 'Due today', token: '--status-due-solid' },
                { name: '1–9 days', token: '--status-overdue-solid' },
                { name: '10–24 days', token: '--status-late-solid' },
                { name: '25+ days', token: '--status-critical-solid' },
              ]}
            />
          </Group>
          <Group label="Delivery and errors" bodyClassName="block">
            <ChipStrip
              chips={[
                { name: 'Sent', token: '--status-info-solid', note: 'Slate' },
                { name: 'Delivered', token: '--status-success-solid', note: 'Forest' },
                { name: 'Paused', token: '--status-paused-solid' },
                { name: 'Danger', token: '--danger' },
              ]}
            />
          </Group>
        </div>
      </div>

      <Group label="Core pairs, measured live" bodyClassName="block">
        <table className="w-full text-sm">
          <caption className="sr-only">
            Core text and background pairs with measured contrast
          </caption>
          <thead className="border-y border-border text-left">
            <tr>
              <th className="micro-label py-2.5 pr-4 font-medium">Pair</th>
              <th className="micro-label hidden py-2.5 pr-4 font-medium sm:table-cell">Used for</th>
              <th className="micro-label py-2.5 pr-4 font-medium">Sample</th>
              <th className="micro-label py-2.5 text-right font-medium">Contrast</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border border-b border-border">
            {CORE_PAIRS.map((p) => (
              <tr key={p.name}>
                <td className="py-2.5 pr-4 text-ink">{p.name}</td>
                <td className="hidden py-2.5 pr-4 text-ink-muted sm:table-cell">{p.use}</td>
                <td className="py-2.5 pr-4">
                  <span
                    className="inline-flex h-7 items-center rounded-xs px-2.5 text-sm font-medium shadow-[inset_0_0_0_1px_var(--border)]"
                    style={{ color: `var(${p.fg})`, background: `var(${p.bg})` }}
                  >
                    Aa ₹1,84,250
                  </span>
                </td>
                <td className="py-2.5 text-right">
                  <ContrastPill fg={p.fg} bg={p.bg} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Group>

      <Group label="Status text (data only), measured live" bodyClassName="block">
        <table className="w-full text-sm">
          <caption className="sr-only">Status colours with measured contrast</caption>
          <thead className="border-y border-border text-left">
            <tr>
              <th className="micro-label py-2.5 pr-4 font-medium">Status</th>
              <th className="micro-label py-2.5 pr-4 font-medium">Used for</th>
              <th className="micro-label hidden py-2.5 pr-4 font-medium sm:table-cell">Solid</th>
              <th className="micro-label py-2.5 text-right font-medium">Text contrast</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border border-b border-border">
            {STATUS_ROWS.map((row) => (
              <tr key={row.tone}>
                <td className="py-2.5 pr-4">
                  <Status tone={row.tone}>{row.label}</Status>
                </td>
                <td className="py-2.5 pr-4 text-ink-muted">{row.use}</td>
                <td className="hidden py-2.5 pr-4 sm:table-cell">
                  <span className="inline-flex items-center gap-2">
                    <span
                      aria-hidden
                      className="size-2.5 rounded-full"
                      style={{ background: `var(--status-${row.token}-solid)` }}
                    />
                    <span className="font-mono text-xs text-ink-muted">
                      {readToken(`--status-${row.token}-solid`).toUpperCase()}
                    </span>
                  </span>
                </td>
                <td className="py-2.5 text-right">
                  {/* Dot + text sits on the canvas; only the filled forms sit on their tint. */}
                  <ContrastPill
                    fg={`--status-${row.token}-fg`}
                    bg={FILLED.has(row.tone) ? `--status-${row.token}-bg` : '--canvas'}
                  />
                </td>
              </tr>
            ))}
            <tr>
              <td className="py-2.5 pr-4">
                <Status tone="missing">Missing contact</Status>
              </td>
              <td className="py-2.5 pr-4 text-ink-muted">No phone or email on file</td>
              <td className="hidden py-2.5 pr-4 text-xs text-ink-muted sm:table-cell">
                Dashed outline
              </td>
              <td className="py-2.5 text-right">
                <ContrastPill fg="--ink-muted" bg="--canvas" />
              </td>
            </tr>
          </tbody>
        </table>
      </Group>
    </Section>
  )
}

/* ── Typography ─────────────────────────────────────────────────────── */

interface TypeRole {
  role: string
  token: string
  spec: string
  sample: ReactNode
}

const ROLES: TypeRole[] = [
  {
    role: 'Hero figure',
    token: 'text-hero · display',
    spec: '72 / 72 · Newsreader 400 · opsz 72',
    sample: <HeroAmount amount={4872310} />,
  },
  {
    role: 'Page title',
    token: 'text-4xl · display',
    spec: '60 / 63 · Newsreader 400 · opsz 72 · −0.015em',
    sample: <span className="display text-4xl text-ink">Outstanding bills</span>,
  },
  {
    role: 'Empty-state headline',
    token: 'text-2xl · display-sm',
    spec: '28 / 32 · Newsreader 400 · opsz 36',
    sample: <span className="display-sm text-2xl text-ink">Nothing outstanding</span>,
  },
  {
    role: 'KPI figure',
    token: 'text-figure',
    spec: '30 / 36 · Hanken 500 · tabular',
    sample: <span className="figures text-figure font-medium text-ink">₹80.8L</span>,
  },
  {
    role: 'Section heading',
    token: 'text-xl',
    spec: '22 / 28 · Hanken 500 · −0.01em',
    sample: <span className="text-xl font-medium text-ink">Reminder schedule</span>,
  },
  {
    role: 'Dialog and sheet title',
    token: 'text-lg',
    spec: '18 / 26 · Hanken 500',
    sample: <span className="text-lg font-medium text-ink">Pause reminders for 12 bills</span>,
  },
  {
    role: 'Body',
    token: 'text-sm',
    spec: '14 / 22 · Hanken 400',
    sample: (
      <span className="text-sm text-ink">
        Shree Ganesh Traders owes <Money amount={84250} /> across 3 bills.
      </span>
    ),
  },
  {
    role: 'UI label',
    token: 'text-xs font-medium',
    spec: '13 / 20 · Hanken 500 · the floor for readable text',
    sample: <span className="text-xs font-medium text-ink">Resume on</span>,
  },
  {
    role: 'Status note',
    token: 'text-note',
    spec: '12 / 16 · Hanken 400 · under a party name only',
    sample: <span className="text-note text-ink-muted">Paused until 15 Dec</span>,
  },
  {
    role: 'Micro-label',
    token: 'micro-label',
    spec: '11 / 16 · Hanken 600 · caps · +0.08em',
    sample: <span className="micro-label">Total outstanding</span>,
  },
  {
    role: 'Identifier',
    token: 'mono',
    spec: '13 / 20 · IBM Plex Mono · bill numbers, tokens, keys only',
    sample: <span className="mono text-ink">NKA/25-26/0412</span>,
  },
]

/** One ledger row, set twice: the old stack and the new one. */
function SpecimenRow({ before }: { before: boolean }) {
  return (
    <div
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-border py-3 sm:grid-cols-[minmax(0,1fr)_9rem_7rem_11rem]',
        before && 'font-[Geist_Variable,sans-serif] [font-feature-settings:"tnum"]',
      )}
    >
      <span className="truncate text-sm font-medium text-ink">Shree Ganesh Traders</span>
      <span className={cn('hidden text-ink-muted sm:block', before ? 'text-xs' : 'mono')}>
        NKA/25-26/0412
      </span>
      <span className="figures text-right text-sm text-ink">₹1,84,250</span>
      <span className="col-span-2 text-xs font-medium text-late sm:col-span-1">
        R2 in 3d · 17d overdue
      </span>
    </div>
  )
}

export function TypeSection() {
  return (
    <Section
      id="type"
      title="Typography"
      description="Hanken Grotesk for UI and every number (its digits are tabular by default; ₹ comes from IBM Plex Sans, matched cap height). Newsreader, a variable serif with optical sizes, only for page titles, the hero figure and empty-state headlines. IBM Plex Mono at 13px only for bill numbers, tokens and keys."
    >
      <Rows>
        {ROLES.map((r) => (
          <div
            key={r.role}
            className="grid items-baseline gap-x-8 gap-y-2 py-5 md:grid-cols-[14rem_minmax(0,1fr)]"
          >
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium text-ink">{r.role}</span>
              <span className="figures text-xs text-ink-muted">{r.spec}</span>
              <span className="mono text-ink-muted">{r.token}</span>
            </div>
            <div className="min-w-0 truncate">{r.sample}</div>
          </div>
        ))}
      </Rows>

      <Group label="The same table row, before and after" bodyClassName="block">
        <div className="flex flex-col gap-6">
          <div>
            <p className="mb-1 text-xs text-ink-muted">Before · Geist throughout</p>
            <SpecimenRow before />
          </div>
          <div>
            <p className="mb-1 text-xs text-ink-muted">
              Now · Hanken Grotesk, Plex Mono bill number
            </p>
            <SpecimenRow before={false} />
          </div>
        </div>
      </Group>

      <div className="grid gap-12 md:grid-cols-2">
        <Group label="Tabular figures: digits line up" bodyClassName="block">
          <div className="flex flex-col items-end divide-y divide-border border-y border-border text-sm text-ink">
            {[123456, 9870.5, 1111111.11, 84250].map((n) => (
              <Money key={n} amount={n} className="w-full py-2 text-right" />
            ))}
          </div>
        </Group>
        <Group label="Hierarchy rule" bodyClassName="block">
          <p className="max-w-prose text-sm text-ink-muted">
            A section heading is lighter than the page title in every way: smaller (22 vs 60), sans,
            weight 500. Nothing on a page outranks its title except the overview hero figure. The
            serif never appears below 28px, except the 20px wordmark.
          </p>
        </Group>
      </div>
    </Section>
  )
}

/* ── Spacing, radius, elevation ─────────────────────────────────────── */

const SPACES = [1, 2, 3, 4, 6, 8, 12, 16, 24] as const

export function SpaceSection() {
  return (
    <Section
      id="space"
      title="Spacing, radius and elevation"
      description="An 8px system with 4px half-steps inside components. Whitespace and single hairlines do the grouping; shadows only for things that float."
    >
      <Group label="Spacing · 4px unit" bodyClassName="flex-col items-stretch gap-2.5">
        {SPACES.map((s) => (
          <div key={s} className="grid grid-cols-[4rem_1fr] items-center gap-4">
            <span className="figures text-xs text-ink-muted">{s * 4}px</span>
            <span className="h-2 rounded-xs bg-forest-700" style={{ width: s * 4 }} />
          </div>
        ))}
      </Group>

      <Group label="Radius" bodyClassName="gap-10">
        {(
          [
            ['rounded-xs', '4px', 'Badges, checkboxes'],
            ['rounded-sm', '6px', 'Buttons, inputs'],
            ['rounded-md', '8px', 'Menus, chip strips'],
            ['rounded-lg', '12px', 'Sheets, dialogs'],
          ] as const
        ).map(([cls, px, note]) => (
          <div key={cls} className="flex flex-col gap-3">
            <div className={cn('size-16 bg-border', cls)} />
            <div className="flex flex-col gap-0.5">
              <span className="font-mono text-xs text-ink">{cls}</span>
              <span className="text-xs text-ink-muted">
                {px} · {note}
              </span>
            </div>
          </div>
        ))}
      </Group>

      <Group
        label="Elevation: the only surfaces on this page"
        bodyClassName="grid grid-cols-2 gap-6 md:grid-cols-4"
      >
        {(
          [
            ['shadow-xs', 'Resting controls'],
            ['shadow-sm', 'Active segment'],
            ['shadow-md', 'Menus, popovers'],
            ['shadow-lg', 'Sheets, dialogs, toasts'],
          ] as const
        ).map(([cls, note]) => (
          <div
            key={cls}
            className={cn('flex h-24 flex-col justify-end gap-0.5 rounded-md bg-surface p-4', cls)}
          >
            <span className="font-mono text-xs text-ink">{cls}</span>
            <span className="text-xs text-ink-muted">{note}</span>
          </div>
        ))}
      </Group>
    </Section>
  )
}

/* ── Motion ─────────────────────────────────────────────────────────── */

export function MotionSection() {
  const [run, setRun] = useState(0)
  return (
    <Section
      id="motion"
      title="Motion"
      description="150–250ms, ease-out, only where it explains a change. Everything becomes instant when the system asks for reduced motion."
    >
      <Group label="Durations" bodyClassName="block">
        <Rows>
          {(
            [
              ['--duration-fast', '150ms', 'Hover, press, toggles'],
              ['--duration-base', '200ms', 'Menus, page entry'],
              ['--duration-slow', '250ms', 'Sheets'],
              ['--ease-out', 'cubic-bezier(0.22, 1, 0.36, 1)', 'Everything that enters'],
            ] as const
          ).map(([token, value, use]) => (
            <div
              key={token}
              className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 py-2.5 text-sm md:grid-cols-[minmax(0,11rem)_minmax(0,15rem)_minmax(0,1fr)]"
            >
              <span className="font-mono text-xs text-ink">{token}</span>
              <span className="font-mono text-xs text-ink-muted">{value}</span>
              <span className="hidden text-ink-muted md:block">{use}</span>
            </div>
          ))}
        </Rows>
      </Group>

      <div className="grid gap-12 md:grid-cols-2">
        <Group label="Page entry: fade and 4px rise" bodyClassName="flex-col items-start gap-4">
          <motion.div
            key={run}
            variants={pageVariants}
            initial="initial"
            animate="animate"
            className="flex flex-col gap-1"
          >
            <span className="display text-2xl text-ink">Content settles into place</span>
          </motion.div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setRun((r) => r + 1)
            }}
          >
            <RotateCcw aria-hidden /> Replay
          </Button>
        </Group>
        <Group label="Count-up: overview figures only" bodyClassName="flex-col items-start gap-2">
          <HeroAmount key={run} amount={4872310} animate className="text-3xl" />
          <span className="text-xs text-ink-muted">
            700ms: the one deliberate exception to the 250ms cap.
          </span>
        </Group>
      </div>
    </Section>
  )
}
