import { FileText, Mail, MessageCircle, PauseCircle, Play, Receipt, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import {
  AgeingBar,
  type AgeingSegment,
  ConfirmDialog,
  CountUp,
  DetailRow,
  DetailSection,
  DetailSheet,
  EmptyState,
  ErrorState,
  FilteredEmptyState,
  Kpi,
  KpiBand,
  Money,
  OverdueStatus,
  RelativeDate,
  Status,
} from '@/components/shared'
import { Button } from '@/components/ui/button'
import { demoSummary } from '@/features/bills'
import { AGEING_BUCKETS, AGEING_LABEL, AGEING_TONE, type AgeingBucket } from '@/lib/ageing'
import { formatINRCompact, formatPhone } from '@/lib/format'

import { Group, Section } from './Section'

/* ── KPI band and ageing bar ────────────────────────────────────────── */

function useDemoSummary() {
  return useMemo(() => {
    // The same seeded ledger as the Bills page and the ledger demo below.
    const s = demoSummary()
    const segments: AgeingSegment<AgeingBucket>[] = AGEING_BUCKETS.map((id) => ({
      id,
      label: AGEING_LABEL[id],
      tone: AGEING_TONE[id],
      amount: s.buckets[id].amount,
      count: s.buckets[id].count,
    }))
    return { segments, total: s.total, billCount: s.billCount, overdue: s.overdue }
  }, [])
}

export function SummarySection({
  bucket,
  onBucketChange,
}: {
  bucket: AgeingBucket | null
  onBucketChange: (b: AgeingBucket | null) => void
}) {
  const { segments, total, billCount, overdue } = useDemoSummary()
  const [loading, setLoading] = useState(false)
  const selected = segments.find((s) => s.id === bucket)

  return (
    <Section
      id="summary"
      title="KPI band and ageing bar"
      description="One strip of figures instead of a grid of cards. The ageing bar shows where the money is stuck; each segment and legend filters the bills table below."
    >
      <Group label="KPI band" bodyClassName="block">
        <KpiBand label="Collections summary">
          <Kpi
            label="Total outstanding"
            loading={loading}
            value={<CountUp value={total} format={(n) => formatINRCompact(n)} />}
            meta={`${String(billCount)} open bills`}
          />
          <Kpi
            label="Overdue"
            tone="critical"
            loading={loading}
            value={formatINRCompact(overdue.amount)}
            meta={`${String(overdue.count)} bills · ${((overdue.amount / total) * 100).toFixed(0)}% of total`}
          />
          <Kpi
            label="Reminders sent today"
            loading={loading}
            value="38"
            meta="34 delivered · 2 failed"
          />
          <Kpi
            label="Collected this month"
            loading={loading}
            value={formatINRCompact(1912400)}
            meta="Since 01 Dec 2026"
          />
        </KpiBand>
      </Group>

      <Group label="Outstanding by age" bodyClassName="block">
        <AgeingBar
          segments={segments}
          selected={bucket}
          onSelectedChange={onBucketChange}
          label="Filter bills by age"
          loading={loading}
        />
        <p className="mt-4 text-xs text-ink-muted" aria-live="polite">
          {selected
            ? `Showing ${String(selected.count)} bills in ${selected.label.toLowerCase()} in the table below. Select it again to clear.`
            : 'Select a segment or legend to filter the table below.'}
        </p>
      </Group>

      <Group label="Loading">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setLoading((l) => !l)
          }}
          aria-pressed={loading}
        >
          {loading ? 'Show figures' : 'Show loading state'}
        </Button>
      </Group>
    </Section>
  )
}

/* ── Empty / error states ───────────────────────────────────────────── */

export function StatesSection() {
  return (
    <Section
      id="states"
      title="Empty, filtered and error states"
      description="Every empty view explains why it is empty and offers exactly one next step. They sit in the space the content would fill, with no card around them."
    >
      <div className="grid gap-12 lg:grid-cols-3 lg:gap-0 lg:divide-x lg:divide-border">
        <Group label="Empty: first run" className="lg:pr-8" bodyClassName="block">
          <EmptyState
            compact
            icon={Receipt}
            title="No bills yet"
            description="Bills appear here after the first sync from Tally."
            action={
              <Button variant="primary" size="sm">
                <RefreshCw aria-hidden /> Sync from Tally
              </Button>
            }
          />
        </Group>
        <Group label="Filtered to nothing" className="lg:px-8" bodyClassName="block">
          <FilteredEmptyState noun="bills" onClear={() => undefined} />
        </Group>
        <Group label="Error with retry" className="lg:pl-8" bodyClassName="block">
          <ErrorState
            compact
            title="Couldn’t load bills"
            description="The server didn’t respond. Your data is safe."
            onRetry={() => toast.info('Retrying…')}
          />
        </Group>
      </div>
    </Section>
  )
}

/* ── Sheet & dialogs ────────────────────────────────────────────────── */

type SheetMode = 'ready' | 'loading' | 'error' | null

export function OverlaySection() {
  const [sheet, setSheet] = useState<SheetMode>(null)
  return (
    <Section
      id="overlays"
      title="Sheet and dialogs"
      description="Details open in a right-side sheet so the list stays in view. Confirmations name the exact consequence."
    >
      <div className="grid gap-12 md:grid-cols-2">
        <Group label="Detail sheet">
          <Button
            variant="secondary"
            onClick={() => {
              setSheet('ready')
            }}
          >
            Open bill detail
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setSheet('loading')
            }}
          >
            Loading
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setSheet('error')
            }}
          >
            Error
          </Button>
        </Group>
        <Group label="Confirm dialog">
          <ConfirmDialog
            trigger={<Button variant="secondary">Pause 12 bills</Button>}
            title="Pause reminders for 12 bills?"
            description="No reminders will go out for these bills until you resume them. Bills already sent today aren’t affected."
            confirmLabel="Pause 12 bills"
            onConfirm={async () => {
              await new Promise((r) => setTimeout(r, 900))
              toast.success('Reminders paused for 12 bills', {
                action: { label: 'Undo', onClick: () => toast('Reminders resumed') },
              })
            }}
          />
          <ConfirmDialog
            tone="danger"
            trigger={<Button variant="danger">Revoke key</Button>}
            title="Revoke the connector key “Office PC”?"
            description="The Tally connector using this key will stop syncing immediately. This can’t be undone; you’ll need to generate a new key."
            confirmLabel="Revoke key"
            onConfirm={() => {
              toast.success('Connector key revoked')
            }}
          />
        </Group>
      </div>

      <DetailSheet
        open={sheet !== null}
        onOpenChange={(o) => {
          if (!o) setSheet(null)
        }}
        loading={sheet === 'loading'}
        error={sheet === 'error'}
        onRetry={() => {
          setSheet('ready')
        }}
        title={<span className="font-mono">NKA/25-26/0412</span>}
        badges={<OverdueStatus days={17} />}
        description="Shree Ganesh Traders"
        footer={
          <>
            <Button variant="ghost">
              <Play aria-hidden /> Send next now
            </Button>
            <Button variant="primary">
              <PauseCircle aria-hidden /> Pause reminders
            </Button>
          </>
        }
      >
        <DetailSection title="Bill">
          <dl>
            <DetailRow label="Outstanding">
              <Money amount={84250} className="text-base font-medium" />
            </DetailRow>
            <DetailRow label="Bill date">
              <RelativeDate value="2026-10-21" mode="date" numeric />
            </DetailRow>
            <DetailRow label="Due date">
              <RelativeDate value="2026-11-20" mode="date" numeric />
            </DetailRow>
          </dl>
        </DetailSection>
        <DetailSection title="Contacts">
          <dl>
            <DetailRow label="WhatsApp">
              <span className="inline-flex items-center gap-2">
                <MessageCircle className="size-4 text-ink-muted" aria-hidden />
                <span className="figures">{formatPhone('+919876543210')}</span>
              </span>
            </DetailRow>
            <DetailRow label="Email">
              <span className="inline-flex items-center gap-2">
                <Mail className="size-4 text-ink-muted" aria-hidden />
                accounts@shreeganesh.in
              </span>
            </DetailRow>
          </dl>
        </DetailSection>
        <DetailSection title="Reminders">
          <ol className="flex flex-col gap-3">
            <li className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-sm">
                <FileText className="size-4 text-ink-muted" aria-hidden /> Reminder 1 · on due date
              </span>
              <Status tone="success">Delivered</Status>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-sm">
                <FileText className="size-4 text-ink-muted" aria-hidden /> Reminder 2 · +10 days
              </span>
              <Status tone="success">Delivered</Status>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-sm">
                <FileText className="size-4 text-ink-muted" aria-hidden /> Reminder 3 · +25 days
              </span>
              <span className="figures text-xs text-ink-muted">Scheduled 15 Dec 2026</span>
            </li>
          </ol>
        </DetailSection>
      </DetailSheet>
    </Section>
  )
}

/* ── Toasts ─────────────────────────────────────────────────────────── */

export function ToastSection() {
  return (
    <Section
      id="toasts"
      title="Toasts"
      description="Results of actions, with Undo where an action is reversible."
    >
      <Group label="Trigger">
        <Button
          variant="secondary"
          onClick={() =>
            toast.success('Reminders paused for Shree Ganesh Traders', {
              description: '6 bills affected',
              action: { label: 'Undo', onClick: () => toast('Reminders resumed') },
            })
          }
        >
          Success with undo
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            toast.error('Tally not reachable', {
              description: 'Make sure Tally is open with the company loaded.',
            })
          }
        >
          Error
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            toast.promise(new Promise((r) => setTimeout(r, 1500)), {
              loading: 'Syncing with Tally…',
              success: 'Synced: 4 new bills, 2 paid',
              error: 'Sync failed',
            })
          }}
        >
          Progress → result
        </Button>
        <Button
          variant="secondary"
          onClick={() => toast.warning('3 templates are waiting for Meta approval')}
        >
          Warning
        </Button>
      </Group>
    </Section>
  )
}
