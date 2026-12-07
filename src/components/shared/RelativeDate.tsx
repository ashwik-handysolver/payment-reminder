import { Tooltip } from '@/components/ui/tooltip'
import { cn } from '@/lib/cn'
import { formatDate, formatDateTime, formatRelative, type DateInput } from '@/lib/format'
import { useNow } from '@/lib/hooks'

interface RelativeDateProps {
  value: DateInput | null | undefined
  /** relative: "12 min ago" · date: "07 Dec 2026" · datetime: "07 Dec 2026, 10:05 am IST" */
  mode?: 'relative' | 'date' | 'datetime'
  /** Tabular figures so dates align in columns. */
  numeric?: boolean
  fallback?: string
  className?: string
}

/** A <time> element with the exact timestamp on hover / focus. */
export function RelativeDate({
  value,
  mode = 'relative',
  numeric = false,
  fallback = '—',
  className,
}: RelativeDateProps) {
  const now = useNow()
  if (!value) return <span className={cn('text-ink-muted', className)}>{fallback}</span>

  const iso = value instanceof Date ? value.toISOString() : value
  const isDateOnly = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  const exact = isDateOnly ? formatDate(value) : formatDateTime(value)
  const text =
    mode === 'relative' ? formatRelative(value, now) : mode === 'date' ? formatDate(value) : exact

  const el = (
    <time
      dateTime={iso}
      className={cn(numeric && 'figures', 'whitespace-nowrap', className)}
      // Focusable only when it reveals extra information.
      tabIndex={mode === 'relative' ? 0 : undefined}
    >
      {text}
    </time>
  )
  return mode === 'relative' ? <Tooltip content={exact}>{el}</Tooltip> : el
}
