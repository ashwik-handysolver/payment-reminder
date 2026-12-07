import { TooltipContent, TooltipRoot, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/cn'
import { formatDate, formatDateTime } from '@/lib/format'

import {
  nodeLabel,
  type NodeState,
  type Severity,
  STAGE_NAME,
  type Track,
  type TrackNode,
  trackAge,
  trackSummary,
} from '../model/schedule'
import type { SkipReason } from '../types'

/** Severity colour for the text and the today marker. Not due reads as plain muted ink. */
const SEVERITY_TEXT: Record<Severity, string> = {
  none: 'text-ink-muted',
  due: 'text-due',
  overdue: 'text-overdue',
  late: 'text-late',
  critical: 'text-critical',
}
const SEVERITY_SOLID: Record<Severity, string> = {
  none: 'bg-ink-faint',
  due: 'bg-due-solid',
  overdue: 'bg-overdue-solid',
  late: 'bg-late-solid',
  critical: 'bg-critical-solid',
}

const CHANNEL_LABEL = { whatsapp: 'WhatsApp', email: 'Email' } as const
const DELIVERY_LABEL = {
  queued: 'Queued',
  sent: 'Sent',
  delivered: 'Delivered',
  failed: 'Failed',
} as const
const SKIP_LABEL: Record<SkipReason, string> = {
  superseded: 'Skipped: a later reminder was already due',
  missing_contact: 'Skipped: no contact on file',
}

/*
 * Node marks. 7px visual, 24px hit area.
 *   delivered  filled forest green
 *   sent       filled slate (sent, not yet confirmed delivered)
 *   failed     danger ring
 *   upcoming   hollow
 *   skipped    grey, struck through
 */
function NodeMark({ state, paused }: { state: NodeState; paused: boolean }) {
  if (paused) {
    return (
      <span
        className={cn(
          'block size-1.75 rounded-full',
          state === 'upcoming'
            ? 'border border-paused-solid bg-canvas'
            : state === 'skipped'
              ? 'bg-border-strong'
              : 'bg-paused-solid',
        )}
      />
    )
  }
  switch (state) {
    case 'delivered':
      return <span className="block size-1.75 rounded-full bg-success-solid" />
    case 'sent':
      return <span className="block size-1.75 rounded-full bg-info-solid" />
    case 'failed':
      return <span className="block size-2.25 rounded-full border-2 border-danger bg-canvas" />
    case 'upcoming':
      return <span className="block size-1.75 rounded-full border border-ink-faint bg-canvas" />
    case 'skipped':
      return (
        <span className="relative block size-1.75">
          <span className="absolute inset-0 rounded-full bg-border-strong" />
          <span className="absolute top-1/2 -left-0.5 h-px w-2.75 -rotate-45 bg-ink-faint" />
        </span>
      )
  }
}

function NodeTooltip({ node }: { node: TrackNode }) {
  return (
    <div className="flex flex-col gap-1 py-0.5">
      <p className="font-medium">
        R{node.stage} · {STAGE_NAME[node.stage]}
        <span className="font-normal opacity-70"> · {formatDate(node.date)}</span>
      </p>
      {node.state === 'upcoming' && <p className="opacity-70">Scheduled</p>}
      {node.state === 'skipped' && node.skippedReason && (
        <p className="opacity-70">{SKIP_LABEL[node.skippedReason]}</p>
      )}
      {node.deliveries.map((d) => (
        <p key={d.channel} className="figures">
          {CHANNEL_LABEL[d.channel]}: {DELIVERY_LABEL[d.status]}
          <span className="opacity-70"> · {formatDateTime(d.at)}</span>
        </p>
      ))}
    </div>
  )
}

/**
 * The reminder track: day −7 to +30 on a 150px rule, R1/R2/R3 at 0, +10 and +25, a thin
 * today marker in the severity colour, and the next step beside it. Past the rule's end the
 * marker gives way to "+Nd" (days since R3). Only the age carries the severity colour.
 * Paused tracks turn slate at half strength.
 *
 * Each node is a button with a 24px hit area and its own accessible name, so the track can
 * be read node by node from the keyboard. `tabbable` lets a table keep one tab stop per row.
 */
export function ReminderTrack({
  track,
  className,
  showText = true,
  text = 'full',
  tabbable = true,
}: {
  track: Track
  className?: string
  showText?: boolean
  /** "full": "R3 sent · 57d overdue". "age": just "57d" (the ledger, where nodes show the stage). */
  text?: 'full' | 'age'
  tabbable?: boolean
}) {
  const paused = track.paused !== null
  const showAge = !paused && track.days > 0 && track.label.age
  return (
    <div className={cn('flex min-w-0 items-center gap-3', className)}>
      <div
        role="group"
        aria-label={trackSummary(track)}
        className="flex shrink-0 items-center gap-1"
      >
        <div className={cn('relative h-6 w-(--track-width)', paused && 'opacity-50')}>
          {/* Rule */}
          <span
            aria-hidden
            className={cn(
              'absolute inset-x-0 top-1/2 h-px -translate-y-1/2',
              paused ? 'bg-paused-solid' : 'bg-border-strong',
            )}
          />
          {/* Today */}
          {track.today !== null && (
            <span
              aria-hidden
              className={cn(
                'absolute top-1.5 bottom-1.5 w-px -translate-x-1/2',
                paused ? 'bg-paused-solid' : SEVERITY_SOLID[track.severity],
              )}
              style={{ left: `${String(track.today * 100)}%` }}
            />
          )}
          {track.nodes.map((node) => (
            <TooltipRoot key={node.stage}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  tabIndex={tabbable ? 0 : -1}
                  aria-label={nodeLabel(node, paused)}
                  className={cn(
                    'absolute top-1/2 grid size-6 -translate-1/2 cursor-default place-items-center rounded-full',
                    'focus-visible:outline-2 focus-visible:outline-focus',
                  )}
                  style={{ left: `${String(node.position * 100)}%` }}
                >
                  <NodeMark state={node.state} paused={paused} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top">
                <NodeTooltip node={node} />
              </TooltipContent>
            </TooltipRoot>
          ))}
        </div>
        {/* In the ledger the slot is always there, so the ages line up down the column. */}
        {(track.overflow !== null || text === 'age') && (
          <span
            aria-hidden
            className={cn('figures text-micro text-ink-faint', text === 'age' && 'w-8')}
          >
            {track.overflow !== null && `+${String(track.overflow)}d`}
          </span>
        )}
      </div>
      {showText && text === 'age' && (
        <span
          aria-hidden
          className={cn(
            'figures text-xs whitespace-nowrap',
            track.days > 0 ? cn('font-medium', SEVERITY_TEXT[track.severity]) : 'text-ink-muted',
          )}
        >
          {trackAge(track)}
        </span>
      )}
      {showText && text === 'full' && (
        <span
          aria-hidden
          className={cn('figures truncate text-xs', paused ? 'text-ink-muted' : 'text-ink')}
        >
          {track.label.text}
          {showAge && (
            <span className={cn('font-medium', SEVERITY_TEXT[track.severity])}>
              {' · '}
              {track.label.age}
            </span>
          )}
        </span>
      )}
    </div>
  )
}
