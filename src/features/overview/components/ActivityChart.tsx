import { useMemo } from 'react'

import type { LogEntry } from '@/features/reminders'
import { cn } from '@/lib/cn'
import { addDays, formatDayMonth } from '@/lib/format'

const SERIES = [
  { key: 'delivered', label: 'Delivered', fill: 'bg-success-solid' },
  { key: 'sent', label: 'Sent', fill: 'bg-info-solid' },
  { key: 'failed', label: 'Failed', fill: 'bg-failed-solid' },
] as const

/** Reminders per day for the last 14 days, stacked by outcome. */
export function ActivityChart({ entries, today }: { entries: LogEntry[]; today: string }) {
  const days = useMemo(() => {
    const out = Array.from({ length: 14 }, (_, i) => {
      const date = addDays(today, i - 13)
      return { date, delivered: 0, sent: 0, failed: 0 }
    })
    const index = new Map(out.map((d, i) => [d.date, i]))
    for (const e of entries) {
      const i = index.get(e.at.slice(0, 10))
      if (i === undefined || e.status === 'skipped' || e.status === 'queued') continue
      const day = out[i]
      if (day) day[e.status] += 1
    }
    return out
  }, [entries, today])
  const max = Math.max(1, ...days.map((d) => d.delivered + d.sent + d.failed))

  return (
    <figure className="flex flex-col gap-3">
      <div
        role="img"
        aria-label="Reminders per day, last 14 days"
        className="flex h-32 items-end gap-1.5"
      >
        {days.map((d) => {
          const total = d.delivered + d.sent + d.failed
          return (
            <div
              key={d.date}
              title={`${formatDayMonth(d.date)}: ${String(total)} reminders`}
              className="flex h-full flex-1 flex-col justify-end"
            >
              <div
                className="flex flex-col-reverse overflow-hidden rounded-xs"
                style={{ height: `${String((total / max) * 100)}%` }}
              >
                {SERIES.map((s) => (
                  <div key={s.key} className={s.fill} style={{ flexGrow: d[s.key] }} />
                ))}
              </div>
              {total === 0 && <div className="h-px bg-border" />}
            </div>
          )
        })}
      </div>
      <figcaption className="flex items-center justify-between text-xs text-ink-muted">
        <span className="figures">{formatDayMonth(days[0]?.date ?? today)}</span>
        <span className="flex gap-3">
          {SERIES.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5">
              <span className={cn('size-2 rounded-full', s.fill)} />
              {s.label}
            </span>
          ))}
        </span>
        <span>Today</span>
      </figcaption>
    </figure>
  )
}
