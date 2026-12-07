import { describe, expect, it } from 'vitest'

import type { ReminderRow, StageState, TableName } from '@/types/database'

import { createDatabase, DbError } from './client'
import { nextReminder, planRun } from './rules'
import { OTHER_ORG_ID, OTHER_OWNER_ID, SEED_ORG_ID, SEED_OWNER_ID, seedDatabase } from './seed'

const today = '2026-12-07'
const now = new Date('2026-12-07T12:00:00+05:30')
const fresh = () => createDatabase(seedDatabase({ today, now }), { today: () => today })

const TABLES: TableName[] = [
  'organizations',
  'profiles',
  'customers',
  'bills',
  'reminder_rules',
  'message_templates',
  'reminders',
  'sync_runs',
  'connector_keys',
]

describe('org isolation (row-level security)', () => {
  it('a user from another org sees nothing of ours, in any table or view', () => {
    const db = fresh()
    const ours = db.connect(SEED_OWNER_ID)
    const theirs = db.connect(OTHER_OWNER_ID)
    const ourIds = new Set(
      TABLES.flatMap((t) => ours.select(t).map((r) => (r as { id: string }).id)),
    )
    expect(ourIds.size).toBeGreaterThan(200)
    for (const table of TABLES) {
      for (const row of theirs.select(table)) {
        expect(ourIds.has((row as { id: string }).id)).toBe(false)
      }
    }
    expect(theirs.view('v_outstanding_bills').every((b) => b.org_id === OTHER_ORG_ID)).toBe(true)
    expect(
      theirs
        .view('v_customer_outstanding')
        .map((c) => c.display_name)
        .sort(),
    ).toEqual(['Classic Offset Printers', 'Shree Ganesh Traders'])
    // And the other way round: their customer with our customer's name stays theirs.
    expect(ours.select('customers').every((c) => c.org_id === SEED_ORG_ID)).toBe(true)
    expect(ours.view('v_outstanding_bills').every((b) => b.org_id === SEED_ORG_ID)).toBe(true)
  })

  it("can't change or add another org's rows", () => {
    const db = fresh()
    const ours = db.connect(SEED_OWNER_ID)
    const theirs = db.connect(OTHER_OWNER_ID)
    const bill = ours.select('bills')[0]
    if (!bill) throw new Error('no bills')
    expect(theirs.update('bills', [bill.id], { is_paused: true })).toEqual([])
    expect(ours.select('bills', (b) => b.id === bill.id)[0]?.is_paused).toBe(bill.is_paused)
    expect(() => theirs.insert('bills', [{ ...bill, id: 'sneaky' }])).toThrow(DbError)
  })

  it('refuses a user with no profile', () => {
    expect(() => fresh().connect('nobody')).toThrow(/signed-in/)
  })
})

describe('idempotency', () => {
  it('records each reminder once per bill, stage and channel', () => {
    const db = fresh()
    const client = db.connect(SEED_OWNER_ID)
    const sent = client.select('reminders', (r) => r.status === 'delivered')[0]
    if (!sent) throw new Error('no delivered reminders')
    const again: ReminderRow = { ...sent, id: 'rem_again' }
    expect(() => client.insert('reminders', [again])).toThrow(/reminders_bill_stage_channel_key/)
    expect(client.insert('reminders', [again], { onConflict: 'ignore' })).toEqual([])
  })
})

describe('catch-up rule', () => {
  const due = '2026-11-01'
  it('sends only the latest due stage and skips the earlier ones', () => {
    expect(planRun(due, new Set(), '2026-11-01')).toEqual({ send: 1, skip: [] })
    expect(planRun(due, new Set(), '2026-11-15')).toEqual({ send: 2, skip: [1] })
    expect(planRun(due, new Set(), '2026-11-30')).toEqual({ send: 3, skip: [1, 2] })
    expect(planRun(due, new Set([1, 2]), '2026-11-20')).toEqual({ send: null, skip: [] })
  })
  it('names the next reminder, with pauses', () => {
    expect(nextReminder(due, new Set([1]), '2026-11-05')).toEqual({ stage: 2, date: '2026-11-11' })
    expect(nextReminder(due, new Set([1]), '2026-11-05', { until: '2026-11-20' })).toEqual({
      stage: 2,
      date: '2026-11-20',
    })
    expect(nextReminder(due, new Set([1]), '2026-11-05', { until: null })).toEqual({
      stage: 2,
      date: null,
    })
    expect(nextReminder(due, new Set([1, 2, 3]), '2026-11-05')).toBeNull()
  })
})

describe('seed', () => {
  const data = seedDatabase({ today, now })
  const client = fresh().connect(SEED_OWNER_ID)
  const bills = client.view('v_outstanding_bills')
  const customers = client.view('v_customer_outstanding')
  const reminders = client.select('reminders')

  it('is deterministic', () => {
    expect(seedDatabase({ today, now })).toEqual(data)
  })

  it('has about 40 customers and 150 bills across every bucket, plus paid ones', () => {
    expect(client.select('customers')).toHaveLength(40)
    expect(client.select('bills')).toHaveLength(150)
    const buckets = new Set(bills.map((b) => b.ageing_bucket))
    expect(buckets).toEqual(
      new Set(['not_due', 'due_today', 'overdue_1_9', 'overdue_10_24', 'overdue_25_plus']),
    )
    expect(client.select('bills', (b) => b.status === 'paid').length).toBeGreaterThan(10)
  })

  it('has customers missing a phone, an email, a WhatsApp opt-in, or everything', () => {
    const all = client.select('customers')
    expect(all.some((c) => !c.phone)).toBe(true)
    expect(all.some((c) => !c.email)).toBe(true)
    expect(all.some((c) => c.phone && !c.whatsapp_opt_in)).toBe(true)
    expect(customers.filter((c) => c.missing_contact).length).toBe(3)
  })

  it('has the 0 / 10 / 25 rules and an approved template per stage and channel', () => {
    expect(client.select('reminder_rules').map((r) => r.offset_days)).toEqual([0, 10, 25])
    const active = client.select('message_templates', (t) => t.is_active)
    expect(active).toHaveLength(6)
    expect(active.every((t) => t.meta_status === 'approved')).toBe(true)
    const statuses = new Set(client.select('message_templates').map((t) => t.meta_status))
    expect(statuses).toEqual(new Set(['draft', 'pending', 'approved', 'rejected']))
  })

  it('shows every reminder track state and both skip reasons', () => {
    const states = new Set<StageState>(bills.flatMap((b) => b.reminder_stages.map((s) => s.state)))
    expect(states).toEqual(new Set(['upcoming', 'sent', 'delivered', 'failed', 'skipped']))
    const reasons = new Set(bills.flatMap((b) => b.reminder_stages.map((s) => s.skip_reason)))
    expect(reasons).toEqual(new Set([null, 'superseded', 'missing_contact']))
  })

  it('never sends twice to a bill on one day, after payment, or while paused', () => {
    const sends = reminders.filter((r) => r.status !== 'skipped')
    const perDay = new Set<string>()
    for (const r of sends) {
      const key = `${r.bill_id}|${r.channel ?? ''}|${(r.sent_at ?? '').slice(0, 10)}`
      expect(perDay.has(key)).toBe(false)
      perDay.add(key)
    }
    const billsById = new Map(client.select('bills').map((b) => [b.id, b]))
    for (const r of sends) {
      const bill = billsById.get(r.bill_id)
      if (bill?.paid_at) expect((r.sent_at ?? '') < bill.paid_at).toBe(true)
    }
    const paused = bills.find(
      (b) => b.customer_name === 'Mahalaxmi Agencies' && b.days_overdue === 4,
    )
    expect(paused?.reminder_stages[0].state).toBe('upcoming')
  })

  it('tells the pause story', () => {
    const byName = (n: string) => customers.find((c) => c.display_name === n)
    expect(byName('Mahalaxmi Agencies')).toMatchObject({
      is_paused: true,
      paused_scope: 'customer',
    })
    expect(byName('Yamuna Sanitary')).toMatchObject({ is_paused: true, paused_until: null })
    expect(byName('Tirupati Packaging')).toMatchObject({
      is_paused: true,
      paused_scope: 'all_bills',
      paused_bill_count: 2,
    })
    // An ended pause no longer counts, and catch-up skipped the stage it covered.
    expect(byName('Saraswati Book Depot')?.is_paused).toBe(false)
    const saraswati = bills.find(
      (b) => b.customer_name === 'Saraswati Book Depot' && b.days_overdue === 30,
    )
    const [r1, r2, r3] = saraswati?.reminder_stages ?? []
    expect(r1?.sent_at?.slice(0, 10)).toBe('2026-11-07')
    expect(r2).toMatchObject({ state: 'skipped', skip_reason: 'superseded' })
    expect(r3?.sent_at?.slice(0, 10)).toBe('2026-12-04')
  })

  it('adds up per customer', () => {
    for (const c of customers) {
      const own = bills.filter((b) => b.customer_id === c.customer_id)
      expect(c.open_bill_count).toBe(own.length)
      expect(c.total_outstanding).toBeCloseTo(
        own.reduce((s, b) => s + b.outstanding_amount, 0),
        2,
      )
      if (own.length) {
        expect(c.oldest_days_overdue).toBe(Math.max(...own.map((b) => b.days_overdue)))
      } else {
        expect(c.oldest_days_overdue).toBeNull()
      }
    }
    expect(customers.find((c) => c.display_name === 'Annapurna Foods')?.failed_bill_count).toBe(2)
  })
})
