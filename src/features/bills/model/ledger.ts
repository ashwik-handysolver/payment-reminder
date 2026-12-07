import { AGEING_BUCKETS, ageingBucket, type AgeingBucket } from '@/lib/ageing'

import type { Bill, Channel, Ledger, Party, Pause } from '../types'
import {
  buildTrack,
  channelStates,
  type ChannelState,
  effectivePause,
  hasAnyChannel,
  type Severity,
  severityRank,
  type Track,
} from './schedule'

/* ── Views ────────────────────────────────────────────────────────────── */

export interface BillView {
  bill: Bill
  party: Party
  days: number
  bucket: AgeingBucket
  track: Track
  channels: Record<Channel, ChannelState>
  missingContact: boolean
  pause: { pause: Pause; scope: 'bill' | 'party' } | null
}

export interface PartyView {
  party: Party
  bills: BillView[]
  total: number
  /** The active bill furthest along (most days overdue), or the furthest paused one when all are paused. Drives the party's track. */
  worst: BillView
  channels: Record<Channel, ChannelState>
  missingContact: boolean
  /** Customer pause, or every bill paused. */
  pause: Pause | null
  severity: Severity
}

export function buildBillViews(ledger: Ledger, today: string): BillView[] {
  const parties = new Map(ledger.parties.map((p) => [p.id, p]))
  return ledger.bills.flatMap((bill) => {
    const party = parties.get(bill.partyId)
    if (!party) return []
    const track = buildTrack(bill, party, today)
    return [
      {
        bill,
        party,
        days: track.days,
        bucket: ageingBucket(track.days),
        track,
        channels: channelStates(party),
        missingContact: !hasAnyChannel(party),
        pause: effectivePause(bill, party),
      },
    ]
  })
}

/* ── Filtering ────────────────────────────────────────────────────────── */

/** Where a bill stands for reminders. Missing contact wins over paused (it's the fix to make). */
export type BillStatus = 'active' | 'paused' | 'missing'
export const BILL_STATUSES: readonly BillStatus[] = ['active', 'paused', 'missing']
export const BILL_STATUS_LABEL: Record<BillStatus, string> = {
  active: 'Active',
  paused: 'Paused',
  missing: 'Missing contact',
}

export function billStatus(v: BillView): BillStatus {
  if (v.missingContact) return 'missing'
  return v.pause ? 'paused' : 'active'
}

export interface LedgerFilter {
  query: string
  bucket: AgeingBucket | null
  /** Only these parties (the "Needs attention" filter). */
  parties?: ReadonlySet<string> | null
  /** One customer. */
  partyId?: string | null
  /** Any of these statuses; empty or null means all. */
  statuses?: ReadonlySet<BillStatus> | null
  /** Outstanding amount bounds, rupees, inclusive. */
  amountMin?: number | null
  amountMax?: number | null
}

export function filterBills(
  views: BillView[],
  { query, bucket, parties, partyId, statuses, amountMin, amountMax }: LedgerFilter,
): BillView[] {
  const q = query.trim().toLowerCase()
  const anyStatus = !statuses || statuses.size === 0
  return views.filter(
    (v) =>
      (!bucket || v.bucket === bucket) &&
      (!parties || parties.has(v.party.id)) &&
      (!partyId || v.party.id === partyId) &&
      (anyStatus || statuses.has(billStatus(v))) &&
      (amountMin == null || v.bill.amount >= amountMin) &&
      (amountMax == null || v.bill.amount <= amountMax) &&
      (!q || v.party.name.toLowerCase().includes(q) || v.bill.billNo.toLowerCase().includes(q)),
  )
}

/* ── Grouping and sorting ─────────────────────────────────────────────── */

export type GroupBy = 'party' | 'bill'
export type SortKey = 'party' | 'amount' | 'age'
export interface Sort {
  key: SortKey
  desc: boolean
}
export const DEFAULT_SORT: Sort = { key: 'age', desc: true }

export function groupByParty(views: BillView[]): PartyView[] {
  const groups = new Map<string, BillView[]>()
  for (const v of views) {
    const list = groups.get(v.party.id)
    if (list) list.push(v)
    else groups.set(v.party.id, [v])
  }
  return [...groups.values()].flatMap((bills) => {
    const first = bills[0]
    if (!first) return []
    const furthest = (list: BillView[], seed: BillView) =>
      list.reduce((a, b) => (b.days > a.days ? b : a), seed)
    // The party row speaks for the bills still being chased: a paused bill only leads
    // when every bill is paused, so one paused bill can't make the customer read "Paused".
    const active = bills.filter((b) => !b.pause)
    const allPaused = active.length === 0
    const worst = allPaused ? furthest(bills, first) : furthest(active, active[0] ?? first)
    return [
      {
        party: first.party,
        bills,
        total: bills.reduce((s, b) => s + b.bill.amount, 0),
        worst,
        channels: first.channels,
        missingContact: first.missingContact,
        pause: first.party.paused ?? (allPaused ? (worst.pause?.pause ?? null) : null),
        severity: worst.track.severity,
      },
    ]
  })
}

const byName = new Intl.Collator('en-IN', { sensitivity: 'base' })

function compareBills(a: BillView, b: BillView, { key, desc }: Sort): number {
  const dir = desc ? -1 : 1
  const primary =
    key === 'party'
      ? byName.compare(a.party.name, b.party.name)
      : key === 'amount'
        ? a.bill.amount - b.bill.amount
        : a.days - b.days
  return primary !== 0 ? primary * dir : byName.compare(a.bill.billNo, b.bill.billNo)
}

function compareParties(a: PartyView, b: PartyView, { key, desc }: Sort): number {
  const dir = desc ? -1 : 1
  const primary =
    key === 'party'
      ? byName.compare(a.party.name, b.party.name)
      : key === 'amount'
        ? a.total - b.total
        : a.worst.days - b.worst.days || a.total - b.total
  return primary !== 0 ? primary * dir : byName.compare(a.party.name, b.party.name)
}

/* ── Sections ─────────────────────────────────────────────────────────── */

/**
 * What the ledger asks of the user, most urgent first:
 * - call: the automation has nothing left (all three reminders out, or the last one failed);
 * - cycle: due or overdue, reminders going out on schedule;
 * - not_due: reminders start on the due date;
 * - held: paused, or no contact to remind.
 */
export type Section = 'call' | 'cycle' | 'not_due' | 'held'
export const SECTIONS: readonly Section[] = ['call', 'cycle', 'not_due', 'held']
export const SECTION_TITLE: Record<Section, string> = {
  call: 'Needs a call',
  cycle: 'In reminder cycle',
  not_due: 'Not due yet',
  held: 'Paused or missing contact',
}

export function billSection(v: BillView): Section {
  if (v.pause || v.missingContact) return 'held'
  if (v.days < 0) return 'not_due'
  return v.track.exhausted ? 'call' : 'cycle'
}

/** A party goes where its most urgent active bill goes; held only when nothing is active. */
export function partySection(p: PartyView): Section {
  if (p.pause || p.missingContact) return 'held'
  const sections = new Set(p.bills.filter((b) => !b.pause).map(billSection))
  return SECTIONS.find((s) => sections.has(s)) ?? 'held'
}

/** Parties a person has to act on: a call to make, or a contact to add. */
export function attentionParties(views: BillView[]) {
  const parties = groupByParty(views)
  const call = parties.filter((p) => partySection(p) === 'call')
  const noContact = parties.filter((p) => p.missingContact)
  return {
    ids: new Set([...call, ...noContact].map((p) => p.party.id)),
    call: call.length,
    noContact: noContact.length,
  }
}

/* ── Visible rows ─────────────────────────────────────────────────────── */

export type LedgerRow =
  | { kind: 'section'; key: string; section: Section; count: number; total: number }
  | { kind: 'party'; key: string; view: PartyView; expanded: boolean }
  | { kind: 'bill'; key: string; view: BillView; depth: 0 | 1; parentKey: string | null }

export const partyKey = (id: string) => `p:${id}`
export const billKey = (id: string) => `b:${id}`

export function ledgerRows(
  views: BillView[],
  { group, sort, expanded }: { group: GroupBy; sort: Sort; expanded: ReadonlySet<string> },
): LedgerRow[] {
  const rows: LedgerRow[] = []
  const heading = (section: Section, count: number, total: number) => {
    rows.push({ kind: 'section', key: `s:${section}`, section, count, total })
  }
  if (group === 'bill') {
    const sorted = [...views].sort((a, b) => compareBills(a, b, sort))
    for (const section of SECTIONS) {
      const list = sorted.filter((v) => billSection(v) === section)
      if (list.length === 0) continue
      heading(
        section,
        list.length,
        list.reduce((s, v) => s + v.bill.amount, 0),
      )
      for (const v of list) {
        rows.push({ kind: 'bill', key: billKey(v.bill.id), view: v, depth: 0, parentKey: null })
      }
    }
    return rows
  }
  const parties = groupByParty(views).sort((a, b) => compareParties(a, b, sort))
  for (const section of SECTIONS) {
    const list = parties.filter((p) => partySection(p) === section)
    if (list.length === 0) continue
    heading(
      section,
      list.length,
      list.reduce((s, p) => s + p.total, 0),
    )
    for (const p of list) {
      const key = partyKey(p.party.id)
      // A one-bill party has nothing to expand: its row stands for the bill.
      const isOpen = p.bills.length > 1 && expanded.has(p.party.id)
      rows.push({ kind: 'party', key, view: p, expanded: isOpen })
      if (isOpen) {
        for (const v of [...p.bills].sort((a, b) => compareBills(a, b, sort))) {
          rows.push({ kind: 'bill', key: billKey(v.bill.id), view: v, depth: 1, parentKey: key })
        }
      }
    }
  }
  return rows
}

/* ── Pages ────────────────────────────────────────────────────────────── */

export const PAGE_SIZE = 50

export interface LedgerPage {
  rows: LedgerRow[]
  /** 0-based, clamped to the last page. */
  page: number
  pageCount: number
  /** Top-level items (parties, or bills when flat) on this page: from–to of total, 1-based. */
  from: number
  to: number
  total: number
}

/**
 * One page of rows. A page holds `size` top-level items (parties, or bills in the flat
 * list); a party's expanded bills stay with it. Each section's heading repeats on every
 * page the section reaches, with the section's full count and subtotal.
 */
export function pageRows(rows: LedgerRow[], page: number, size = PAGE_SIZE): LedgerPage {
  const isItem = (r: LedgerRow) => r.kind === 'party' || (r.kind === 'bill' && r.depth === 0)
  const total = rows.filter(isItem).length
  const pageCount = Math.max(1, Math.ceil(total / size))
  const p = Math.min(Math.max(0, page), pageCount - 1)
  const start = p * size
  const end = start + size
  const out: LedgerRow[] = []
  let heading: LedgerRow | null = null
  let shown: LedgerRow | null = null
  let item = -1
  for (const r of rows) {
    if (r.kind === 'section') {
      heading = r
      continue
    }
    if (isItem(r)) item += 1
    if (item < start || item >= end) continue
    if (heading && heading !== shown) {
      out.push(heading)
      shown = heading
    }
    out.push(r)
  }
  return {
    rows: out,
    page: p,
    pageCount,
    from: total === 0 ? 0 : start + 1,
    to: Math.min(total, end),
    total,
  }
}

/** Bill ids a row stands for: itself, every bill of a party, or none for a heading. */
export function rowBillIds(row: LedgerRow): string[] {
  if (row.kind === 'section') return []
  return row.kind === 'bill' ? [row.view.bill.id] : row.view.bills.map((b) => b.bill.id)
}

/* ── Summary (KPI band, ageing bar, footer) ───────────────────────────── */

export interface LedgerSummary {
  billCount: number
  partyCount: number
  total: number
  overdue: { amount: number; count: number }
  dueThisWeek: { amount: number; count: number }
  attention: { missingContact: number; failed: number }
  paused: { amount: number; count: number }
  buckets: Record<AgeingBucket, { amount: number; count: number }>
}

export function summarize(views: BillView[]): LedgerSummary {
  const buckets = Object.fromEntries(
    AGEING_BUCKETS.map((b) => [b, { amount: 0, count: 0 }]),
  ) as Record<AgeingBucket, { amount: number; count: number }>
  const s: LedgerSummary = {
    billCount: views.length,
    partyCount: new Set(views.map((v) => v.party.id)).size,
    total: 0,
    overdue: { amount: 0, count: 0 },
    dueThisWeek: { amount: 0, count: 0 },
    attention: { missingContact: 0, failed: 0 },
    paused: { amount: 0, count: 0 },
    buckets,
  }
  for (const v of views) {
    const amt = v.bill.amount
    s.total += amt
    buckets[v.bucket].amount += amt
    buckets[v.bucket].count += 1
    if (v.days > 0) {
      s.overdue.amount += amt
      s.overdue.count += 1
    }
    if (v.days >= -7 && v.days <= 0) {
      s.dueThisWeek.amount += amt
      s.dueThisWeek.count += 1
    }
    if (v.missingContact) s.attention.missingContact += 1
    if (v.track.nodes.some((n) => n.state === 'failed')) s.attention.failed += 1
    if (v.pause) {
      s.paused.amount += amt
      s.paused.count += 1
    }
  }
  return s
}

export { severityRank }
