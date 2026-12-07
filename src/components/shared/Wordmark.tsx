import { cn } from '@/lib/cn'

/**
 * "Payment Reminders" in Newsreader, in the sidebar's paper ink, with one dot in the
 * on-dark violet as the only mark. Collapsed: "PR". Sits on forest.
 */
export function Wordmark({
  collapsed = false,
  className,
}: {
  collapsed?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-baseline font-display text-brand font-normal tracking-display text-sidebar-ink',
        className,
      )}
    >
      {collapsed ? (
        <span aria-label="Payment Reminders">PR</span>
      ) : (
        <span className="whitespace-nowrap">Payment Reminders</span>
      )}
      <span aria-hidden className="ml-0.5 size-1.5 shrink-0 rounded-full bg-accent-on-dark" />
    </span>
  )
}
