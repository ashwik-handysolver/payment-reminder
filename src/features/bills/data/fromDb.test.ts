import { describe, expect, it } from 'vitest'

import { createDatabase, SEED_OWNER_ID, seedDatabase } from '@/lib/db'

import { buildBillViews, summarize } from '../model/ledger'
import { ledgerFromClient, writePauses } from './fromDb'

const today = '2026-12-07'
const now = new Date('2026-12-07T12:00:00+05:30')
const connect = () =>
  createDatabase(seedDatabase({ today, now }), { today: () => today }).connect(SEED_OWNER_ID)

describe('bills ledger from the views', () => {
  it('maps every open bill with its three stages', () => {
    const ledger = ledgerFromClient(connect(), today)
    expect(ledger.bills.length).toBeGreaterThan(120)
    expect(ledger.bills.every((b) => b.reminders.map((r) => r.stage).join() === '1,2,3')).toBe(true)
    // The last sync started 12 minutes ago and finished a few seconds later.
    const started = now.getTime() - 12 * 60_000
    const finished = new Date(ledger.syncedAt).getTime()
    expect(finished - started).toBeGreaterThan(0)
    expect(finished - started).toBeLessThan(60_000)
  })

  it('drops ended pauses and counts the rest', () => {
    const ledger = ledgerFromClient(connect(), today)
    const party = (name: string) => ledger.parties.find((p) => p.name === name)
    expect(party('Saraswati Book Depot')?.paused).toBeNull()
    expect(party('Mahalaxmi Agencies')?.paused?.until).toBe('2026-12-15')
    const summary = summarize(buildBillViews(ledger, today))
    expect(summary.paused.count).toBeGreaterThanOrEqual(10)
    expect(summary.attention.failed).toBeGreaterThan(0)
    expect(summary.attention.missingContact).toBeGreaterThan(0)
  })

  it('writes pauses and resumes through the client', () => {
    const client = connect()
    const ledger = ledgerFromClient(client, today)
    const target = ledger.parties.find((p) => p.name === 'Tirupati Packaging')
    if (!target) throw new Error('missing customer')
    const pause = { until: '2026-12-20', reason: 'Testing', since: now.toISOString() }

    writePauses(client, [{ target: { kind: 'party', id: target.id }, pause }])
    const paused = client.view('v_customer_outstanding').find((c) => c.customer_id === target.id)
    expect(paused).toMatchObject({
      is_paused: true,
      paused_scope: 'customer',
      paused_until: '2026-12-20',
    })

    // Resuming the customer also clears the pauses on its bills.
    writePauses(client, [{ target: { kind: 'party', id: target.id }, pause: null }])
    const resumed = client.view('v_customer_outstanding').find((c) => c.customer_id === target.id)
    expect(resumed).toMatchObject({ is_paused: false, paused_bill_count: 0 })
    expect(
      client.view('v_outstanding_bills').filter((b) => b.customer_id === target.id && b.is_paused),
    ).toEqual([])
  })
})
