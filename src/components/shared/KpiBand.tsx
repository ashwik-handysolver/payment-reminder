import type { ReactNode } from 'react'

import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/cn'

/**
 * One surface split into equal cells by hairlines. No per-cell borders or shadows:
 * the band reads as a single ledger strip, not a grid of cards.
 */
export function KpiBand({
  children,
  label,
  plain = false,
  className,
}: {
  children: ReactNode
  /** Accessible name for the group, e.g. "Collections summary". */
  label: string
  /** No cell fill and no outer inset: figures sit on the canvas, aligned with the page title. */
  plain?: boolean
  className?: string
}) {
  return (
    <dl
      aria-label={label}
      className={cn(
        // gap-px over a hairline-coloured background draws the dividers; it also
        // gives correct rules when the band wraps to two rows on small screens.
        'grid grid-cols-2 gap-px border-y border-border bg-border lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none',
        plain
          ? '[--kpi-bg:var(--canvas)] [--kpi-inset:0px]'
          : '[--kpi-bg:var(--surface)] [--kpi-inset:calc(var(--spacing)*6)]',
        className,
      )}
    >
      {children}
    </dl>
  )
}

const DOT: Record<KpiTone, string> = {
  neutral: 'bg-neutral-solid',
  due: 'bg-due-solid',
  overdue: 'bg-overdue-solid',
  late: 'bg-late-solid',
  critical: 'bg-critical-solid',
  success: 'bg-success-solid',
}
type KpiTone = 'neutral' | 'due' | 'overdue' | 'late' | 'critical' | 'success'

export function Kpi({
  label,
  value,
  meta,
  tone,
  loading = false,
  muted = false,
  action,
}: {
  label: string
  value: ReactNode
  /** One line under the figure, e.g. "152 open bills". */
  meta?: ReactNode
  /** Severity dot before the label. Always paired with the label text. */
  tone?: KpiTone
  loading?: boolean
  /** The figure isn't meaningful yet (e.g. before today's run). */
  muted?: boolean
  /**
   * Makes the whole cell a toggle (e.g. "filter to these"). Drawn as an overlay button so the
   * term/definition pair stays intact for screen readers.
   */
  action?: { onClick: () => void; pressed: boolean; label: string }
}) {
  return (
    <div
      className={cn(
        'relative flex min-w-0 flex-col bg-(--kpi-bg) px-6 py-3.5 first:pl-(--kpi-inset)',
        action && 'transition-fast transition-colors hover:bg-hover',
        action?.pressed && 'bg-accent-subtle hover:bg-accent-subtle',
      )}
      aria-busy={loading || undefined}
    >
      {action && !loading && (
        <button
          type="button"
          aria-pressed={action.pressed}
          aria-label={action.label}
          onClick={action.onClick}
          className={cn(
            'absolute inset-0 z-1 cursor-pointer outline-none',
            'focus-visible:shadow-[inset_0_0_0_2px_var(--focus)]',
            action.pressed && 'shadow-[inset_0_-2px_0_var(--accent)]',
          )}
        />
      )}
      <dt className="micro-label flex items-center gap-2">
        {tone && <span aria-hidden className={cn('size-1.5 rounded-full', DOT[tone])} />}
        <span className="truncate">{label}</span>
      </dt>
      {loading ? (
        <dd className="mt-2 flex flex-col gap-2">
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-4 w-20" />
        </dd>
      ) : (
        <dd className="mt-2 flex flex-col gap-0.5">
          <span
            className={cn('figures text-figure font-medium', muted ? 'text-ink-muted' : 'text-ink')}
          >
            {value}
          </span>
          {meta && <span className="figures text-xs text-ink-muted">{meta}</span>}
        </dd>
      )}
    </div>
  )
}
