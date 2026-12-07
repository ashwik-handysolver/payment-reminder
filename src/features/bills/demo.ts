import { createDatabase, SEED_OWNER_ID, seedDatabase } from '@/lib/db'
import { todayInOrg } from '@/lib/format'

import { ledgerFromClient } from './data/fromDb'
import { buildBillViews, summarize, type LedgerSummary } from './model/ledger'
import type { Ledger } from './types'

/** A private copy of the seeded ledger for the design reference; edits there stay there. */
export function makeDemoLedger(billCount?: number): Ledger {
  const today = todayInOrg()
  const db = createDatabase(seedDatabase({ today, billCount }), { today: () => today })
  return ledgerFromClient(db.connect(SEED_OWNER_ID), today)
}

export function demoSummary(billCount?: number): LedgerSummary {
  return summarize(buildBillViews(makeDemoLedger(billCount), todayInOrg()))
}

export type { LedgerSummary }
