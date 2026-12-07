import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'

import { AGEING_BUCKETS, type AgeingBucket } from '@/lib/ageing'

import {
  BILL_STATUSES,
  type BillStatus,
  DEFAULT_SORT,
  type GroupBy,
  type Sort,
  type SortKey,
} from '../model/ledger'

/*
 * Everything a user would want to share or come back to lives in the URL:
 *   q      search text
 *   group  "bill" for the flat list (party is the default and is omitted)
 *   age    ageing bucket filter
 *   sort   "amount" ascending, "-amount" descending (default "-age" is omitted)
 *   open   expanded parties, comma-separated ids
 *   bill   the bill open in the detail sheet
 *   page   1-based page of the ledger (1 is omitted); any filter or sort change resets it
 *   party  one customer id
 *   status comma-separated: active, paused, missing
 *   min    outstanding amount at least (rupees); max: at most
 *   attention  "1" to show only parties that need a call or have no contact
 */

const SORT_KEYS: readonly SortKey[] = ['party', 'amount', 'age']

function parseSort(raw: string | null): Sort {
  if (!raw) return DEFAULT_SORT
  const desc = raw.startsWith('-')
  const key = raw.replace(/^-/, '') as SortKey
  return SORT_KEYS.includes(key) ? { key, desc } : DEFAULT_SORT
}

const parseAmount = (raw: string | null) => {
  if (raw === null || raw.trim() === '') return null
  const n = Number(raw)
  return Number.isFinite(n) && n >= 0 ? n : null
}

const formatSort = (s: Sort) => `${s.desc ? '-' : ''}${s.key}`

export interface LedgerUrlState {
  query: string
  group: GroupBy
  bucket: AgeingBucket | null
  sort: Sort
  expanded: ReadonlySet<string>
  billId: string | null
  attention: boolean
  partyId: string | null
  statuses: ReadonlySet<BillStatus>
  amountMin: number | null
  amountMax: number | null
  /** 0-based. */
  page: number
}

export function useLedgerUrlState() {
  const [params, setParams] = useSearchParams()

  const state = useMemo<LedgerUrlState>(() => {
    const age = params.get('age')
    return {
      query: params.get('q') ?? '',
      group: params.get('group') === 'bill' ? 'bill' : 'party',
      bucket: AGEING_BUCKETS.includes(age as AgeingBucket) ? (age as AgeingBucket) : null,
      sort: parseSort(params.get('sort')),
      expanded: new Set((params.get('open') ?? '').split(',').filter(Boolean)),
      billId: params.get('bill'),
      attention: params.get('attention') === '1',
      partyId: params.get('party'),
      statuses: new Set(
        (params.get('status') ?? '')
          .split(',')
          .filter((s): s is BillStatus => BILL_STATUSES.includes(s as BillStatus)),
      ),
      amountMin: parseAmount(params.get('min')),
      amountMax: parseAmount(params.get('max')),
      page: Math.max(0, (Number.parseInt(params.get('page') ?? '1', 10) || 1) - 1),
    }
  }, [params])

  /** Replace-in-place for filter tweaks; push only when opening a bill (so Back closes it). */
  const update = useCallback(
    (patch: Record<string, string | null>, push = false) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [k, v] of Object.entries(patch)) {
            if (v === null || v === '') next.delete(k)
            else next.set(k, v)
          }
          return next
        },
        { replace: !push, preventScrollReset: true },
      )
    },
    [setParams],
  )

  const actions = useMemo(
    () => ({
      setQuery: (q: string) => {
        update({ q, page: null })
      },
      setGroup: (g: GroupBy) => {
        update({ group: g === 'party' ? null : g, page: null })
      },
      setBucket: (b: AgeingBucket | null) => {
        update({ age: b, page: null })
      },
      setSort: (s: Sort) => {
        const raw = formatSort(s)
        update({ sort: raw === formatSort(DEFAULT_SORT) ? null : raw, page: null })
      },
      setExpanded: (ids: ReadonlySet<string>) => {
        update({ open: [...ids].join(',') })
      },
      openBill: (id: string | null) => {
        update({ bill: id }, id !== null)
      },
      setPage: (page: number) => {
        update({ page: page > 0 ? String(page + 1) : null })
      },
      setFilters: (f: {
        partyId: string | null
        statuses: ReadonlySet<BillStatus>
        amountMin: number | null
        amountMax: number | null
      }) => {
        update({
          party: f.partyId,
          status: BILL_STATUSES.filter((s) => f.statuses.has(s)).join(','),
          min: f.amountMin === null ? null : String(f.amountMin),
          max: f.amountMax === null ? null : String(f.amountMax),
          page: null,
        })
      },
      setAttention: (on: boolean) => {
        update({ attention: on ? '1' : null, page: null })
      },
      clearFilters: () => {
        update({
          q: null,
          age: null,
          attention: null,
          party: null,
          status: null,
          min: null,
          max: null,
          page: null,
        })
      },
    }),
    [update],
  )

  return [state, actions] as const
}
