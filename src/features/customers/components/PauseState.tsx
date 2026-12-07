import { Status } from '@/components/shared'
import { pauseLabel } from '@/features/bills'

import type { CustomerView } from '../model/customers'

/**
 * The customer's pause in one line. A customer pause names itself as such and says how many
 * bills it overrides, so nobody wonders why a bill's own "Active" isn't sending.
 */
export function PauseState({ customer: c }: { customer: CustomerView }) {
  if (c.pauseState === 'customer' && c.party.paused) {
    return (
      <Status tone="paused" title={c.party.paused.reason ?? undefined}>
        {pauseLabel(c.party.paused)} · all bills
      </Status>
    )
  }
  if (c.pauseState === 'all_bills') {
    return <Status tone="paused">Every bill paused</Status>
  }
  if (c.pauseState === 'some_bills') {
    return (
      <span className="text-xs text-ink-muted">
        {c.billPauses} of {c.openCount} bills paused
      </span>
    )
  }
  // Normal: no label (the design system never labels the default state).
  return null
}
