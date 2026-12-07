import { Mail, PauseCircle, Play } from 'lucide-react'
import { type ReactNode, useState } from 'react'

import { SentMessages } from '@/features/reminders'
import { Link } from 'react-router'

import {
  DetailRow,
  DetailSection,
  DetailSheet,
  Money,
  OverdueStatus,
  RelativeDate,
} from '@/components/shared'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { formatDate, formatDateTime, formatDayMonth, formatPhone } from '@/lib/format'

import type { PauseRequest } from '../hooks/usePauseActions'
import type { BillView } from '../model/ledger'
import {
  CHANNEL_NAME,
  type NodeState,
  STAGE_NAME,
  STAGE_OFFSET,
  type TrackNode,
} from '../model/schedule'
import type { Channel, Delivery, SkipReason } from '../types'
import { WhatsAppGlyph } from './ChannelGlyphs'
import { ReminderTrack } from './ReminderTrack'

const STATE_TEXT: Record<NodeState, string> = {
  delivered: 'Delivered',
  sent: 'Sent',
  failed: 'Failed',
  skipped: 'Skipped',
  upcoming: 'Scheduled',
}
const STATE_CLASS: Record<NodeState, string> = {
  delivered: 'text-success',
  sent: 'text-info',
  failed: 'text-failed',
  skipped: 'text-ink-muted',
  upcoming: 'text-ink-muted',
}
const DOT: Record<NodeState, string> = {
  delivered: 'bg-success-solid',
  sent: 'bg-info-solid',
  failed: 'border-2 border-danger bg-surface',
  skipped: 'bg-border-strong',
  upcoming: 'border border-ink-faint bg-surface',
}
const SKIP_TEXT: Record<SkipReason, string> = {
  superseded:
    'A later reminder was already due (the bill arrived late from Tally, or reminders were paused), so only the latest one went out.',
  missing_contact: 'No WhatsApp number or email on file.',
}
const DELIVERY_TEXT: Record<Delivery['status'], string> = {
  queued: 'Queued',
  sent: 'Sent',
  delivered: 'Delivered',
  failed: 'Failed',
}

const ChannelIcon = ({ channel }: { channel: Channel }) =>
  channel === 'whatsapp' ? (
    <WhatsAppGlyph className="size-3.5 text-ink-muted" />
  ) : (
    <Mail aria-hidden strokeWidth={1.75} className="size-3.5 shrink-0 text-ink-muted" />
  )

function TimelineItem({ node, last, billId }: { node: TrackNode; last: boolean; billId: string }) {
  const [showMessage, setShowMessage] = useState(false)
  return (
    <li className="relative grid grid-cols-[16px_1fr] gap-x-3 pb-5 last:pb-0">
      {!last && (
        <span
          aria-hidden
          className="absolute top-4 bottom-0 left-2 w-px -translate-x-1/2 bg-border"
        />
      )}
      <span aria-hidden className="grid h-5 place-items-center">
        <span className={cn('block size-2.5 rounded-full', DOT[node.state])} />
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
          <span className="font-medium text-ink">
            R{node.stage} · {STAGE_NAME[node.stage]}
            <span className="font-normal text-ink-muted">
              {' '}
              ·{' '}
              {node.stage === 1
                ? 'on the due date'
                : `${String(STAGE_OFFSET[node.stage])} days after`}
            </span>
          </span>
          <span className={cn('figures text-xs font-medium', STATE_CLASS[node.state])}>
            {STATE_TEXT[node.state]} · {formatDayMonth(node.sentAt ?? node.date)}
          </span>
        </p>
        {node.state === 'skipped' && node.skippedReason && (
          <p className="text-xs text-ink-muted">{SKIP_TEXT[node.skippedReason]}</p>
        )}
        {node.deliveries.length > 0 && (
          <ul className="flex flex-col gap-1">
            {node.deliveries.map((d) => (
              <li key={d.channel} className="flex flex-col text-xs">
                <span className="flex items-center gap-2 text-ink-muted">
                  <ChannelIcon channel={d.channel} />
                  <span className={cn(d.status === 'failed' ? 'text-failed' : 'text-ink')}>
                    {CHANNEL_NAME[d.channel]} · {DELIVERY_TEXT[d.status]}
                  </span>
                  <span className="figures">{formatDateTime(d.at)}</span>
                </span>
                {d.error && <span className="pl-5.5 text-failed">{d.error}</span>}
              </li>
            ))}
          </ul>
        )}
        {node.deliveries.length > 0 && (
          <button
            type="button"
            aria-expanded={showMessage}
            onClick={() => {
              setShowMessage((s) => !s)
            }}
            className="self-start text-xs font-medium text-accent underline-offset-4 hover:underline"
          >
            {showMessage ? 'Hide message' : 'View message'}
          </button>
        )}
        {showMessage && <SentMessages billId={billId} stage={node.stage} />}
      </div>
    </li>
  )
}

function ContactValue({
  ok,
  children,
  reason,
}: {
  ok: boolean
  children: ReactNode
  reason?: string
}) {
  return ok ? (
    <span className="figures">{children}</span>
  ) : (
    <span className="text-ink-muted">{reason}</span>
  )
}

interface BillSheetProps {
  view: BillView | null
  open: boolean
  onOpenChange: (open: boolean) => void
  loading: boolean
  /** The id in the URL doesn't match a bill (paid since, or a stale link). */
  notFound: boolean
  syncedAt: string | null
  onPause: (r: PauseRequest) => void
  onResume: (r: PauseRequest) => void
}

/** Full detail for one bill: exact amount with paise, the reminder timeline, contacts. */
export function BillSheet({
  view,
  open,
  onOpenChange,
  loading,
  notFound,
  syncedAt,
  onPause,
  onResume,
}: BillSheetProps) {
  if (!view) {
    return (
      <DetailSheet
        open={open}
        onOpenChange={onOpenChange}
        loading={loading}
        title="Bill not found"
        description={
          notFound ? 'It may have been paid and removed at the last Tally sync.' : undefined
        }
      />
    )
  }

  const { bill, party, track, channels, pause } = view
  const billTarget: PauseRequest = {
    target: { kind: 'bills', ids: [bill.id] },
    subject: `bill ${bill.billNo}`,
  }
  const partyTarget: PauseRequest = { target: { kind: 'party', id: party.id }, subject: party.name }

  return (
    <DetailSheet
      open={open}
      onOpenChange={onOpenChange}
      title={party.name}
      description={
        <>
          <span className="mono text-ink">{bill.billNo}</span>
          <span className="figures"> · Billed {formatDate(bill.billDate)}</span>
        </>
      }
      footer={
        pause ? (
          <Button
            variant="secondary"
            onClick={() => {
              onResume(pause.scope === 'party' ? partyTarget : billTarget)
            }}
          >
            <Play aria-hidden />
            {pause.scope === 'party' ? `Resume ${party.name}` : 'Resume reminders'}
          </Button>
        ) : (
          <Button
            variant="secondary"
            onClick={() => {
              onPause(billTarget)
            }}
          >
            <PauseCircle aria-hidden />
            Pause reminders…
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-1 pb-5">
        <span className="micro-label">Outstanding</span>
        <Money amount={bill.amount} className="text-figure font-medium text-ink" />
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
          <span className="figures">Due {formatDate(bill.dueDate)}</span>
          <OverdueStatus days={view.days} />
        </span>
      </div>

      {pause && (
        <div className="mb-5 flex gap-3 border-l-2 border-paused-solid py-1 pl-3">
          <div className="flex flex-col gap-0.5 text-sm">
            <p className="font-medium text-paused">
              {pause.pause.until
                ? `Paused until ${formatDate(pause.pause.until)}`
                : 'Paused until resumed'}
            </p>
            <p className="text-xs text-ink-muted">
              {pause.scope === 'party'
                ? `Set for every bill from ${party.name}`
                : 'Set for this bill'}{' '}
              on <span className="figures">{formatDate(pause.pause.since)}</span>
              {pause.pause.reason && <> · “{pause.pause.reason}”</>}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col">
        <DetailSection title="Reminders">
          <div className="pb-3">
            <ReminderTrack track={track} />
          </div>
          <ol className="flex flex-col">
            {track.nodes.map((node, i) => (
              <TimelineItem
                key={node.stage}
                node={node}
                billId={bill.id}
                last={i === track.nodes.length - 1}
              />
            ))}
          </ol>
        </DetailSection>

        <DetailSection title="Contact">
          <dl>
            <DetailRow label="WhatsApp">
              <ContactValue ok={channels.whatsapp.available} reason={channels.whatsapp.reason}>
                {formatPhone(party.phone)}
              </ContactValue>
              {!channels.whatsapp.available && party.phone && (
                <span className="figures block text-xs text-ink-muted">
                  {formatPhone(party.phone)}
                </span>
              )}
            </DetailRow>
            <DetailRow label="Email">
              <ContactValue ok={channels.email.available} reason={channels.email.reason}>
                <span className="break-all">{party.email}</span>
              </ContactValue>
            </DetailRow>
          </dl>
          <div>
            <Button asChild variant="ghost" size="sm" className="-ml-2">
              <Link to={`/customers?customer=${encodeURIComponent(party.id)}`}>
                Open customer to edit contacts
              </Link>
            </Button>
          </div>
        </DetailSection>

        <DetailSection title="From Tally">
          <dl>
            <DetailRow label="Bill no.">
              <span className="mono">{bill.billNo}</span>
            </DetailRow>
            <DetailRow label="Bill date">
              <span className="figures">{formatDate(bill.billDate)}</span>
            </DetailRow>
            <DetailRow label="Due date">
              <span className="figures">{formatDate(bill.dueDate)}</span>
            </DetailRow>
            <DetailRow label="Last synced">
              <RelativeDate value={syncedAt} />
            </DetailRow>
          </dl>
        </DetailSection>
      </div>
    </DetailSheet>
  )
}
