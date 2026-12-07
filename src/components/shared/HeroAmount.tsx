import { cn } from '@/lib/cn'
import { formatINR } from '@/lib/format'
import { useCountUp } from '@/lib/hooks'

const groupFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

interface HeroAmountProps {
  amount: number
  /** Count up from the previous value (Overview). Respects reduced motion. */
  animate?: boolean
  className?: string
}

/**
 * The one big figure on a screen. The ₹ sign is set smaller, in the sans face and muted,
 * so the serif digits carry the weight. Offsets are in em so they scale with the figure.
 */
export function HeroAmount({ amount, animate = false, className }: HeroAmountProps) {
  const counted = useCountUp(amount)
  const shown = animate ? counted : amount
  return (
    <span className={cn('display figures inline-flex items-start text-hero text-ink', className)}>
      <span
        aria-hidden
        className="mt-[0.2em] mr-[0.08em] font-sans text-[0.4em] font-normal text-ink-muted"
      >
        ₹
      </span>
      <span aria-hidden>{groupFmt.format(Math.round(shown))}</span>
      <span className="sr-only">{formatINR(amount, { whole: true })}</span>
    </span>
  )
}
