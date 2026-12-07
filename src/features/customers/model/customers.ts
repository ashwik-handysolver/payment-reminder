import {
  type BillView,
  buildBillViews,
  channelStates,
  type Ledger,
  type Party,
  type Severity,
  severityFor,
  type StageOutcome,
} from '@/features/bills'

/**
 * Pause state as a customer sees it. A customer pause overrides every bill's own setting;
 * "all bills" means each open bill was paused on its own (the customer itself is not).
 */
export type CustomerPauseState = 'customer' | 'all_bills' | 'some_bills' | 'none'

export interface CustomerView {
  party: Party
  /** Open bills, most overdue first. */
  bills: BillView[]
  openCount: number
  total: number
  /** Days overdue of the oldest open bill; negative when nothing is due yet; null with none open. */
  oldestDays: number | null
  severity: Severity
  pauseState: CustomerPauseState
  /** Bills paused on their own (hidden by, but kept under, a customer pause). */
  billPauses: number
  missingContact: boolean
}

export function buildCustomers(ledger: Ledger, today: string): CustomerView[] {
  const views = buildBillViews(ledger, today)
  const byParty = new Map<string, BillView[]>()
  for (const v of views) {
    const list = byParty.get(v.party.id)
    if (list) list.push(v)
    else byParty.set(v.party.id, [v])
  }
  return ledger.parties.map((party) => {
    const bills = [...(byParty.get(party.id) ?? [])].sort((a, b) => b.days - a.days)
    const billPauses = bills.filter((b) => b.bill.paused !== null).length
    const oldestDays = bills[0]?.days ?? null
    const pauseState: CustomerPauseState = party.paused
      ? 'customer'
      : bills.length > 0 && billPauses === bills.length
        ? 'all_bills'
        : billPauses > 0
          ? 'some_bills'
          : 'none'
    return {
      party,
      bills,
      openCount: bills.length,
      total: bills.reduce((s, b) => s + b.bill.amount, 0),
      oldestDays,
      severity: oldestDays === null ? 'none' : severityFor(oldestDays),
      pauseState,
      billPauses,
      missingContact: (() => {
        const ch = channelStates(party)
        return !ch.whatsapp.available && !ch.email.available
      })(),
    }
  })
}

export interface HistoryEntry {
  key: string
  billId: string
  billNo: string
  stage: StageOutcome['stage']
  state: Exclude<StageOutcome['state'], 'upcoming'>
  /** When it went out (or was decided, for skips). */
  at: string
  outcome: StageOutcome
}

/** Every reminder decided for this customer's open bills, newest first. */
export function reminderHistory(c: CustomerView): HistoryEntry[] {
  return c.bills
    .flatMap((v) =>
      v.bill.reminders.flatMap((r): HistoryEntry[] =>
        r.state === 'upcoming'
          ? []
          : [
              {
                key: `${v.bill.id}:${String(r.stage)}`,
                billId: v.bill.id,
                billNo: v.bill.billNo,
                stage: r.stage,
                state: r.state,
                at: r.sentAt ?? r.date,
                outcome: r,
              },
            ],
      ),
    )
    .sort((a, b) => b.at.localeCompare(a.at))
}
