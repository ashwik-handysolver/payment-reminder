import { ageingBucket } from '@/lib/ageing'
import { daysBetween } from '@/lib/format'
import type {
  CustomerOutstandingRow,
  DateOnly,
  OutstandingBillRow,
  ReminderRow,
  ReminderStage,
  StageChannelStatus,
  StageStatus,
  Tables,
  TableName,
  Timestamp,
} from '@/types/database'

import { availableChannels, isPauseActive, nextReminder, stageDate, STAGES } from './rules'

/** Every table's rows, as one org can see them. */
export type TableData = { [K in TableName]: Tables[K][] }

/**
 * The two views, as pure functions over table rows. They mirror what the Postgres views
 * compute, so callers read one row per bill or customer with nothing left to join.
 */

const earliest = (values: (Timestamp | null)[]): Timestamp | null =>
  values.reduce<Timestamp | null>(
    (min, v) => (v !== null && (min === null || v < min) ? v : min),
    null,
  )

function groupBy<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const row of rows) {
    const k = key(row)
    const list = map.get(k)
    if (list) list.push(row)
    else map.set(k, [row])
  }
  return map
}

/** One stage's outcome, rolled up from its per-channel rows. */
export function stageStatus(
  dueDate: DateOnly,
  stage: ReminderStage,
  rows: ReminderRow[],
): StageStatus {
  const skipped = rows.find((r) => r.status === 'skipped')
  const sends = rows.filter((r) => r.status !== 'skipped' && r.channel !== null)
  const channels: StageChannelStatus[] = sends.map((r) => ({
    channel: r.channel ?? 'email',
    status: r.status === 'skipped' ? 'failed' : r.status,
    recipient: r.recipient,
    at: r.delivered_at ?? r.failed_at ?? r.sent_at ?? r.created_at,
    failure_reason: r.failure_reason,
  }))
  const state: StageStatus['state'] =
    sends.length === 0
      ? skipped
        ? 'skipped'
        : 'upcoming'
      : sends.some((r) => r.status === 'delivered')
        ? 'delivered'
        : sends.every((r) => r.status === 'failed')
          ? 'failed'
          : sends.every((r) => r.status === 'queued')
            ? 'upcoming'
            : 'sent'
  return {
    stage,
    scheduled_for: stageDate(dueDate, stage),
    state,
    skip_reason: sends.length === 0 ? (skipped?.skip_reason ?? null) : null,
    sent_at: earliest(sends.map((r) => r.sent_at)),
    delivered_at: earliest(sends.map((r) => r.delivered_at)),
    failed_at: state === 'failed' ? earliest(sends.map((r) => r.failed_at)) : null,
    skipped_at: sends.length === 0 && skipped ? skipped.created_at : null,
    channels,
  }
}

/** v_outstanding_bills: open bills, ordered by due date. */
export function vOutstandingBills(data: TableData, today: DateOnly): OutstandingBillRow[] {
  const customers = new Map(data.customers.map((c) => [c.id, c]))
  const reminders = groupBy(data.reminders, (r) => r.bill_id)
  const rows: OutstandingBillRow[] = []
  for (const bill of data.bills) {
    if (bill.status !== 'open') continue
    const customer = customers.get(bill.customer_id)
    if (!customer) continue
    const channels = availableChannels(customer)
    const pausedBy = isPauseActive(bill, today)
      ? ('bill' as const)
      : isPauseActive(customer, today)
        ? ('customer' as const)
        : null
    const pause = pausedBy === 'bill' ? bill : pausedBy === 'customer' ? customer : null
    const billReminders = reminders.get(bill.id) ?? []
    const [r1, r2, r3] = STAGES.map((s) =>
      stageStatus(
        bill.due_date,
        s,
        billReminders.filter((r) => r.stage === s),
      ),
    ) as [StageStatus, StageStatus, StageStatus]
    const decided = new Set(STAGES.filter((s) => billReminders.some((r) => r.stage === s)))
    const missing = channels.length === 0
    const next = missing
      ? null
      : nextReminder(bill.due_date, decided, today, pause ? { until: pause.paused_until } : null)
    const days = daysBetween(bill.due_date, today)
    rows.push({
      id: bill.id,
      org_id: bill.org_id,
      customer_id: bill.customer_id,
      customer_name: customer.display_name,
      bill_no: bill.bill_no,
      bill_date: bill.bill_date,
      due_date: bill.due_date,
      amount: bill.amount,
      outstanding_amount: bill.outstanding_amount,
      last_synced_at: bill.last_synced_at,
      days_overdue: days,
      ageing_bucket: ageingBucket(days),
      has_whatsapp: channels.includes('whatsapp'),
      has_email: channels.includes('email'),
      missing_contact: missing,
      is_paused: pause !== null,
      paused_scope: pausedBy,
      paused_reason: pause?.paused_reason ?? null,
      paused_until: pause?.paused_until ?? null,
      paused_at: pause?.paused_at ?? null,
      next_reminder_stage: next?.stage ?? null,
      next_reminder_date: next?.date ?? null,
      reminder_stages: [r1, r2, r3],
    })
  }
  return rows.sort((a, b) => (a.due_date < b.due_date ? -1 : a.due_date > b.due_date ? 1 : 0))
}

/** The stage that last went out (or was tried), ignoring upcoming and skipped ones. */
const lastAttempt = (row: OutstandingBillRow) =>
  [...row.reminder_stages].reverse().find((s) => s.state !== 'upcoming' && s.state !== 'skipped')

const byName = new Intl.Collator('en-IN', { sensitivity: 'base' })

/** v_customer_outstanding: one row per customer, including those with nothing open. */
export function vCustomerOutstanding(data: TableData, today: DateOnly): CustomerOutstandingRow[] {
  const bills = groupBy(vOutstandingBills(data, today), (b) => b.customer_id)
  const reminders = groupBy(data.reminders, (r) => r.customer_id)
  return data.customers
    .map((c): CustomerOutstandingRow => {
      const open = bills.get(c.id) ?? []
      const channels = availableChannels(c)
      const overdue = open.filter((b) => b.days_overdue > 0)
      const oldest = open.reduce<OutstandingBillRow | null>(
        (a, b) => (a === null || b.days_overdue > a.days_overdue ? b : a),
        null,
      )
      const customerPaused = isPauseActive(c, today)
      const allBillsPaused =
        !customerPaused && open.length > 0 && open.every((b) => b.paused_scope === 'bill')
      const reasons = new Set(open.map((b) => b.paused_reason))
      const untils = open.map((b) => b.paused_until)
      const nextDates = open.flatMap((b) => (b.next_reminder_date ? [b.next_reminder_date] : []))
      const sent = (reminders.get(c.id) ?? []).flatMap((r) => (r.sent_at ? [r.sent_at] : []))
      return {
        customer_id: c.id,
        org_id: c.org_id,
        display_name: c.display_name,
        tally_ledger_name: c.tally_ledger_name,
        phone: c.phone,
        email: c.email,
        whatsapp_opt_in: c.whatsapp_opt_in,
        has_whatsapp: channels.includes('whatsapp'),
        has_email: channels.includes('email'),
        missing_contact: channels.length === 0,
        open_bill_count: open.length,
        total_outstanding: open.reduce((s, b) => s + b.outstanding_amount, 0),
        overdue_bill_count: overdue.length,
        overdue_amount: overdue.reduce((s, b) => s + b.outstanding_amount, 0),
        oldest_due_date: oldest?.due_date ?? null,
        oldest_days_overdue: oldest?.days_overdue ?? null,
        is_paused: customerPaused || allBillsPaused,
        paused_scope: customerPaused ? 'customer' : allBillsPaused ? 'all_bills' : null,
        paused_reason: customerPaused
          ? c.paused_reason
          : allBillsPaused && reasons.size === 1
            ? (open[0]?.paused_reason ?? null)
            : null,
        paused_until: customerPaused
          ? c.paused_until
          : allBillsPaused
            ? (untils.filter((u) => u !== null).sort()[0] ?? null)
            : null,
        paused_bill_count: open.filter((b) => b.is_paused).length,
        failed_bill_count: open.filter((b) => lastAttempt(b)?.state === 'failed').length,
        next_reminder_date: nextDates.sort()[0] ?? null,
        last_reminder_at: sent.sort().at(-1) ?? null,
      }
    })
    .sort((a, b) => byName.compare(a.display_name, b.display_name))
}
