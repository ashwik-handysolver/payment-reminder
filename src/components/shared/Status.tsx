import { AlertTriangle, type LucideIcon, UserX, XCircle } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

export type StatusTone =
  | 'neutral'
  | 'due'
  | 'overdue'
  | 'late'
  | 'critical'
  | 'paused'
  | 'info'
  | 'success'
  | 'failed'
  | 'missing'

/*
 * Two forms, on purpose:
 *  - Dot + text (default): a 6px dot in the status colour, 13px text in its AA shade.
 *    No fill, no border, no icon.
 *  - Filled: only Failed, 25+ days overdue and Missing contact. These need action, so
 *    they are the only statuses allowed to shout.
 * The default state is never labelled: no "Active". No status means normal.
 */
const TEXT: Record<StatusTone, string> = {
  neutral: 'text-neutral',
  due: 'text-due',
  overdue: 'text-overdue',
  late: 'text-late',
  critical: 'text-critical',
  paused: 'text-paused',
  info: 'text-info',
  success: 'text-success',
  failed: 'text-failed',
  missing: 'text-neutral',
}

const DOT: Record<StatusTone, string> = {
  neutral: 'bg-neutral-solid',
  due: 'bg-due-solid',
  overdue: 'bg-overdue-solid',
  late: 'bg-late-solid',
  critical: 'bg-critical-solid',
  paused: 'bg-paused-solid',
  info: 'bg-info-solid',
  success: 'bg-success-solid',
  failed: 'bg-failed-solid',
  missing: 'bg-neutral-solid',
}

const FILL: Partial<Record<StatusTone, { className: string; icon: LucideIcon }>> = {
  failed: { className: 'bg-failed-bg text-failed', icon: XCircle },
  critical: { className: 'bg-critical-bg text-critical', icon: AlertTriangle },
  missing: { className: 'border border-dashed border-border-strong text-neutral', icon: UserX },
}

interface StatusProps {
  tone: StatusTone
  children: ReactNode
  className?: string
  title?: string
}

export function Status({ tone, children, className, title }: StatusProps) {
  const fill = FILL[tone]
  if (fill) {
    const Icon = fill.icon
    return (
      <span
        title={title}
        className={cn(
          'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-xs px-2 text-xs font-medium whitespace-nowrap',
          fill.className,
          className,
        )}
      >
        <Icon aria-hidden strokeWidth={2.25} className="size-3.5 shrink-0" />
        {children}
      </span>
    )
  }
  return (
    <span
      title={title}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 text-xs font-medium whitespace-nowrap',
        TEXT[tone],
        className,
      )}
    >
      <span aria-hidden className={cn('size-1.5 shrink-0 rounded-full', DOT[tone])} />
      {children}
    </span>
  )
}

/** Severity tone for a days-overdue value (negative = not yet due). */
function overdueTone(days: number): StatusTone {
  if (days < 0) return 'neutral'
  if (days === 0) return 'due'
  if (days <= 9) return 'overdue'
  if (days <= 24) return 'late'
  return 'critical'
}

/** "Due in 6d" · "Due today" · "4d overdue". 25+ days is the only filled form. */
export function OverdueStatus({ days, className }: { days: number; className?: string }) {
  const label =
    days < 0 ? `Due in ${String(-days)}d` : days === 0 ? 'Due today' : `${String(days)}d overdue`
  return (
    <Status tone={overdueTone(days)} className={className}>
      <span className="figures">{label}</span>
    </Status>
  )
}
