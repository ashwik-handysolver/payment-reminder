import { LedgerDemo } from '@/features/bills'
import type { AgeingBucket } from '@/lib/ageing'

import { Section } from './Section'

export function TableSection({ bucket }: { bucket: AgeingBucket | null }) {
  return (
    <Section
      id="table"
      wide
      title="Outstanding bills ledger"
      description="No card: hairline rows on the canvas, a sticky micro-label header, severity as a 2px left edge and the reminder track as the status. Grouped by party by default. Keys: ↑/↓ or J/K move, Enter opens, X selects, →/← expand and collapse, / searches."
    >
      <LedgerDemo bucket={bucket} />
    </Section>
  )
}
