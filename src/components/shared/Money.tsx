import { cn } from '@/lib/cn'
import { formatINR, formatINRCompact, splitINR } from '@/lib/format'

interface MoneyProps {
  amount: number
  /** ₹1.2L style. The full amount is still available to screen readers and on hover. */
  compact?: boolean
  /** Drop paise (₹1,23,456). */
  whole?: boolean
  /** Paise in a lighter ink so rupees scan faster in dense tables. */
  mutePaise?: boolean
  className?: string
}

export function Money({ amount, compact, whole, mutePaise = true, className }: MoneyProps) {
  const full = formatINR(amount)
  if (compact) {
    return (
      <span className={cn('figures', className)} title={full}>
        <span aria-hidden>{formatINRCompact(amount)}</span>
        <span className="sr-only">{full}</span>
      </span>
    )
  }
  if (whole) {
    return <span className={cn('figures', className)}>{formatINR(amount, { whole: true })}</span>
  }
  const { whole: rupees, paise } = splitINR(amount)
  return (
    <span className={cn('figures whitespace-nowrap', className)}>
      {rupees}
      <span className={cn(mutePaise && 'text-ink-muted')}>{paise}</span>
    </span>
  )
}
