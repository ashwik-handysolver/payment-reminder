import { describe, expect, it } from 'vitest'

import { createDatabase, SEED_OWNER_ID, seedDatabase } from '@/lib/db'

// Test-only reach into the bills feature's data mapping (the app goes through its index).
import { ledgerFromClient, writeContact } from '../../bills/data/fromDb'
import { contactFormSchema, toContactChange, toE164 } from '../../bills/model/contact'
import { buildCustomers, reminderHistory } from './customers'

const today = '2026-12-07'
const now = new Date('2026-12-07T12:00:00+05:30')
const connect = () =>
  createDatabase(seedDatabase({ today, now }), { today: () => today }).connect(SEED_OWNER_ID)

describe('customers', () => {
  it('lists every customer, with totals that match their open bills', () => {
    const client = connect()
    const ledger = ledgerFromClient(client, today)
    const customers = buildCustomers(ledger, today)
    expect(customers.length).toBe(ledger.parties.length)
    const total = customers.reduce((s, c) => s + c.total, 0)
    expect(total).toBeCloseTo(
      ledger.bills.reduce((s, b) => s + b.amount, 0),
      2,
    )
  })

  it('marks customer pauses as overriding, and per-bill pauses separately', () => {
    const customers = buildCustomers(ledgerFromClient(connect(), today), today)
    const by = (name: string) => customers.find((c) => c.party.name === name)
    expect(by('Mahalaxmi Agencies')?.pauseState).toBe('customer')
    expect(by('Tirupati Packaging')?.pauseState).toBe('all_bills')
    expect(by('Saraswati Book Depot')?.pauseState).not.toBe('customer')
  })

  it('reads reminder history newest first, without upcoming stages', () => {
    const customers = buildCustomers(ledgerFromClient(connect(), today), today)
    const c = customers.find((x) => x.party.name === 'Annapurna Foods')
    const history = c ? reminderHistory(c) : []
    expect(history.length).toBeGreaterThan(0)
    expect(history.some((h) => h.state === 'failed')).toBe(true)
    for (let i = 1; i < history.length; i++) {
      expect((history[i - 1]?.at ?? '') >= (history[i]?.at ?? '')).toBe(true)
    }
  })
})

describe('contact edits', () => {
  it('normalises Indian mobiles to E.164', () => {
    expect(toE164('98765 43210')).toBe('+919876543210')
    expect(toE164('+91 98765-43210')).toBe('+919876543210')
    expect(toE164('09876543210')).toBe('+919876543210')
    expect(toE164('')).toBeNull()
    expect(toE164('12345')).toBeUndefined()
  })

  it('validates and rejects WhatsApp opt-in without a mobile', () => {
    expect(contactFormSchema.safeParse({ phone: '', email: '', whatsappOptIn: true }).success).toBe(
      false,
    )
    expect(
      contactFormSchema.safeParse({ phone: '', email: 'not-an-email', whatsappOptIn: false })
        .success,
    ).toBe(false)
    expect(
      contactFormSchema.safeParse({ phone: '98765 43210', email: '', whatsappOptIn: true }).success,
    ).toBe(true)
  })

  it('writes contacts and a contactless customer becomes reachable', () => {
    const client = connect()
    const before = buildCustomers(ledgerFromClient(client, today), today)
    const gupta = before.find((c) => c.party.name === 'Gupta General Stores')
    expect(gupta?.missingContact).toBe(true)
    writeContact(
      client,
      toContactChange(gupta?.party.id ?? '', {
        phone: '98765 43210',
        email: 'accounts@gupta.example',
        whatsappOptIn: true,
      }),
    )
    const after = buildCustomers(ledgerFromClient(client, today), today).find(
      (c) => c.party.name === 'Gupta General Stores',
    )
    expect(after?.missingContact).toBe(false)
    expect(after?.party.phone).toBe('+919876543210')
  })
})
