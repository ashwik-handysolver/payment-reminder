import { PauseCircle, Play, X } from 'lucide-react'
import { useState } from 'react'

import { ConfirmDialog, DetailRow, DetailSection, DetailSheet, Money } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'

import { Group, Section } from './Section'

const ROWS = [
  { name: 'Ambika Cloth Centre', amount: 201529, note: 'R3 sent · 45d overdue', tone: 'critical' },
  { name: 'New India Traders', amount: 999362, note: 'R3 sent · 44d overdue', tone: 'critical' },
  { name: 'Vardhman Textiles', amount: 415653, note: 'R3 in 1d · 24d overdue', tone: 'late' },
  { name: 'Rathi Spices', amount: 288831, note: 'R3 in 3d · 22d overdue', tone: 'late' },
  { name: 'Sharma Medical Hall', amount: 126204, note: 'R2 in 6d · 4d overdue', tone: 'overdue' },
  {
    name: 'Om Sai Provision Store',
    amount: 191425,
    note: 'R2 in 8d · 2d overdue',
    tone: 'overdue',
  },
  { name: 'Deccan Paints', amount: 16552, note: 'Due in 1d', tone: 'none' },
  { name: 'Durga Enterprises', amount: 268781, note: 'Due in 2d', tone: 'none' },
  { name: 'Anand Dairy Supplies', amount: 148995, note: 'Due in 3d', tone: 'none' },
  { name: 'Tirupati Packaging', amount: 136096, note: 'Due in 7d', tone: 'none' },
] as const

const EDGE = {
  critical: 'before:bg-critical-solid',
  late: 'before:bg-late-solid',
  overdue: 'before:bg-overdue-solid',
  none: '',
} as const
const TEXT = {
  critical: 'text-critical',
  late: 'text-late',
  overdue: 'text-overdue',
  none: 'text-ink-muted',
} as const

function DemoRows({ selected = [] }: { selected?: number[] }) {
  return (
    <>
      {ROWS.map((r, i) => (
        <div
          key={r.name}
          className={cn(
            'relative grid h-13 grid-cols-[minmax(0,1fr)_7rem_11rem] items-center gap-4 border-b border-border px-4 text-sm',
            r.tone !== 'none' && 'before:absolute before:inset-y-0 before:left-0 before:w-0.5',
            EDGE[r.tone],
            selected.includes(i) && 'bg-accent-subtle/60',
          )}
        >
          <span className="truncate text-ink">{r.name}</span>
          <Money amount={r.amount} whole className="text-right text-ink" />
          <span className={cn('truncate text-xs font-medium', TEXT[r.tone])}>{r.note}</span>
        </div>
      ))}
    </>
  )
}

export function DepthSection() {
  const [sheet, setSheet] = useState(false)

  return (
    <Section
      id="depth"
      title="Depth"
      description="Spatial cues, not a style. Frosted material appears in exactly three places: the sticky table header, the floating bulk bar and the ⌘K palette. Opening a sheet or dialog pushes the page back a step. Shadows are tinted toward forest and only used on things that float."
    >
      <div className="grid gap-12">
        <Group label="Frosted sticky header · scroll the table" bodyClassName="block">
          <div className="h-72 overflow-y-auto rounded-md shadow-[inset_0_0_0_1px_var(--border)]">
            <div className="frosted micro-label sticky top-0 z-10 grid h-9 grid-cols-[minmax(0,1fr)_7rem_11rem] items-center gap-4 border-b border-border px-4">
              <span>Party</span>
              <span className="text-right">Amount</span>
              <span>Reminders</span>
            </div>
            <DemoRows />
          </div>
          <p className="mt-3 text-xs text-ink-muted">
            Paper at 85% with a 12px blur. Solid paper when the browser can’t blur or the user asks
            for reduced transparency.
          </p>
        </Group>

        <Group label="Floating bulk bar" bodyClassName="block">
          <div className="relative h-72 overflow-hidden rounded-md shadow-[inset_0_0_0_1px_var(--border)]">
            <DemoRows selected={[1, 2, 4]} />
            <div className="frosted absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-md border border-border py-1.5 pr-1.5 pl-4 whitespace-nowrap shadow-lg">
              <span className="figures pr-2 text-sm font-medium text-accent">3 selected</span>
              <span aria-hidden className="h-5 w-px bg-border" />
              <Button size="sm" variant="ghost" className="text-ink">
                <PauseCircle aria-hidden />
                Pause reminders
              </Button>
              <Button size="sm" variant="ghost" className="text-ink">
                <Play aria-hidden />
                Resume
              </Button>
              <Button size="sm" variant="ghost" aria-label="Clear selection">
                <X aria-hidden />
              </Button>
            </div>
          </div>
          <p className="mt-3 text-xs text-ink-muted">
            The count is the one violet element: it describes the selection.
          </p>
        </Group>
      </div>

      <Group label="Sheet push-back">
        <Button
          variant="secondary"
          onClick={() => {
            setSheet(true)
          }}
        >
          Open a sheet
        </Button>
        <ConfirmDialog
          trigger={<Button variant="secondary">Open a dialog</Button>}
          title="Pause reminders for 3 bills?"
          description="Watch the page behind this dialog: it scales to 98.5% and dims slightly, then returns when you close it."
          confirmLabel="Pause reminders"
          onConfirm={() => undefined}
        />
        <p className="w-full text-xs text-ink-muted">
          200ms ease-out, scaled around the centre of the viewport. Off under reduced motion.
        </p>
      </Group>

      <DetailSheet
        open={sheet}
        onOpenChange={setSheet}
        title="New India Traders"
        description="The page behind has stepped back."
      >
        <DetailSection title="Bill">
          <dl>
            <DetailRow label="Outstanding">
              <Money amount={999362.4} className="text-base font-medium" />
            </DetailRow>
            <DetailRow label="Bills">7</DetailRow>
          </dl>
        </DetailSection>
      </DetailSheet>
    </Section>
  )
}
