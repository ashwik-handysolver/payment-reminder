import { describe, expect, it } from 'vitest'

import { createDatabase, SEED_OWNER_ID, seedDatabase } from '@/lib/db'

import { ledgerFromClient } from '../data/fromDb'
import {
  attentionParties,
  billStatus,
  buildBillViews,
  DEFAULT_SORT,
  filterBills,
  groupByParty,
  ledgerRows,
  pageRows,
  partySection,
  SECTIONS,
} from './ledger'
import { nodeLabel } from './schedule'

const today = '2026-12-07'
const now = new Date('2026-12-07T12:00:00+05:30')
const views = () => {
  const client = createDatabase(seedDatabase({ today, now }), { today: () => today }).connect(
    SEED_OWNER_ID,
  )
  return buildBillViews(ledgerFromClient(client, today), today)
}

describe('ledger sections', () => {
  it('heads each non-empty section, in order, with matching subtotals', () => {
    const all = views()
    const rows = ledgerRows(all, { group: 'party', sort: DEFAULT_SORT, expanded: new Set() })
    const headings = rows.filter((r) => r.kind === 'section')
    expect(headings.map((h) => h.section)).toEqual(SECTIONS)
    const parties = rows.filter((r) => r.kind === 'party')
    expect(headings.reduce((s, h) => s + h.count, 0)).toBe(parties.length)
    const total = all.reduce((s, v) => s + v.bill.amount, 0)
    expect(headings.reduce((s, h) => s + h.total, 0)).toBeCloseTo(total, 2)
    // Every party sits under its own section's heading.
    let current: string | null = null
    for (const r of rows) {
      if (r.kind === 'section') current = r.section
      else if (r.kind === 'party') expect(partySection(r.view)).toBe(current)
    }
  })

  it('never expands a one-bill party', () => {
    const all = views()
    const ids = new Set(groupByParty(all).map((p) => p.party.id))
    const rows = ledgerRows(all, { group: 'party', sort: DEFAULT_SORT, expanded: ids })
    for (const r of rows) {
      if (r.kind === 'party' && r.view.bills.length === 1) expect(r.expanded).toBe(false)
    }
    expect(rows.filter((r) => r.kind === 'bill').every((r) => r.parentKey !== null)).toBe(true)
  })

  it('puts paused and contactless parties under held, never under needs a call', () => {
    const parties = groupByParty(views())
    const held = (name: string) => {
      const p = parties.find((x) => x.party.name === name)
      return p ? partySection(p) : null
    }
    expect(held('Yamuna Sanitary')).toBe('held')
    expect(held('Gupta General Stores')).toBe('held')
  })

  it('filters to parties that need attention', () => {
    const all = views()
    const attention = attentionParties(all)
    expect(attention.ids.size).toBe(attention.call + attention.noContact)
    const shown = filterBills(all, { query: '', bucket: null, parties: attention.ids })
    expect(shown.length).toBeGreaterThan(0)
    expect(shown.every((v) => attention.ids.has(v.party.id))).toBe(true)
  })
})

describe('track node labels', () => {
  it('names stage, state, date and channel', () => {
    const labels = views().flatMap((v) => v.track.nodes.map((n) => nodeLabel(n, false)))
    expect(
      labels.some((l) => /^R[123] delivered on \d{2} \w{3} via (WhatsApp|Email)/.test(l)),
    ).toBe(true)
    expect(labels.some((l) => /^R[123] failed on /.test(l))).toBe(true)
    expect(labels.some((l) => /^R[123] skipped: /.test(l))).toBe(true)
    expect(labels.some((l) => /^R[123] due on /.test(l))).toBe(true)
  })
})

describe('ledger pages', () => {
  it('pages top-level items, repeats section headings, keeps children with parents', () => {
    const all = views()
    const parties = groupByParty(all)
    const expanded = new Set(parties.map((p) => p.party.id))
    const rows = ledgerRows(all, { group: 'party', sort: DEFAULT_SORT, expanded })
    const size = 7
    const first = pageRows(rows, 0, size)
    expect(first.pageCount).toBe(Math.ceil(parties.length / size))
    expect(first.from).toBe(1)
    expect(first.to).toBe(size)
    const seen: string[] = []
    for (let p = 0; p < first.pageCount; p++) {
      const page = pageRows(rows, p, size)
      // Every page opens with a heading, and every bill row follows its own party.
      expect(page.rows[0]?.kind).toBe('section')
      const keys = new Set(page.rows.map((r) => r.key))
      for (const r of page.rows) {
        if (r.kind === 'bill' && r.parentKey) expect(keys.has(r.parentKey)).toBe(true)
        if (r.kind === 'party') seen.push(r.key)
      }
    }
    expect(seen.length).toBe(parties.length)
    expect(new Set(seen).size).toBe(parties.length)
    // Out-of-range pages clamp to the last one.
    expect(pageRows(rows, 999, size).page).toBe(first.pageCount - 1)
  })
})

describe('ledger filters', () => {
  it('filters by status, customer and amount range, and they combine', () => {
    const all = views()
    const q = { query: '', bucket: null }
    const paused = filterBills(all, { ...q, statuses: new Set(['paused'] as const) })
    expect(paused.length).toBeGreaterThan(0)
    expect(paused.every((v) => billStatus(v) === 'paused')).toBe(true)
    const missing = filterBills(all, { ...q, statuses: new Set(['missing'] as const) })
    expect(missing.every((v) => v.missingContact)).toBe(true)
    const both = filterBills(all, { ...q, statuses: new Set(['paused', 'missing'] as const) })
    expect(both.length).toBe(paused.length + missing.length)

    const party = all[0]?.party.id ?? ''
    const mine = filterBills(all, { ...q, partyId: party })
    expect(mine.length).toBeGreaterThan(0)
    expect(mine.every((v) => v.party.id === party)).toBe(true)

    const ranged = filterBills(all, { ...q, amountMin: 100000, amountMax: 300000 })
    expect(ranged.every((v) => v.bill.amount >= 100000 && v.bill.amount <= 300000)).toBe(true)
    const narrowed = filterBills(all, {
      ...q,
      amountMin: 100000,
      amountMax: 300000,
      statuses: new Set(['active'] as const),
    })
    expect(narrowed.length).toBeLessThanOrEqual(ranged.length)
    expect(narrowed.every((v) => billStatus(v) === 'active')).toBe(true)
  })
})
