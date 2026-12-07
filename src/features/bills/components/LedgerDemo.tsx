import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { AgeingBucket } from '@/lib/ageing'
import { formatINRCompact, todayInOrg } from '@/lib/format'

import { makeDemoLedger } from '../demo'
import type { PauseRequest } from '../hooks/usePauseActions'
import {
  buildBillViews,
  DEFAULT_SORT,
  filterBills,
  type GroupBy,
  ledgerRows,
  type Sort,
  summarize,
} from '../model/ledger'
import { DEFAULT_COLUMNS } from '../model/view'
import { applyPause } from '../model/pause'
import { type LedgerColumns, type LedgerStatus, LedgerTable } from './LedgerTable'
import { LedgerToolbar } from './LedgerToolbar'

type DemoState = 'ready' | 'loading' | 'empty' | 'error'

/**
 * The real ledger on local state, for the design reference: every state, and a
 * 1,000-bill dataset to show window virtualisation. Pausing applies instantly here
 * (the Bills page goes through the pause dialog).
 */
export function LedgerDemo({ bucket = null }: { bucket?: AgeingBucket | null }) {
  const [large, setLarge] = useState(false)
  const [state, setState] = useState<DemoState>('ready')
  const [ledger, setLedger] = useState(() => makeDemoLedger())
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<GroupBy>('party')
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT)
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set())
  const [columns, setColumns] = useState<LedgerColumns>(DEFAULT_COLUMNS)
  const [selection, setSelection] = useState<Set<string>>(() => new Set())
  const today = todayInOrg()

  const views = useMemo(() => buildBillViews(ledger, today), [ledger, today])
  const filtered = useMemo(() => filterBills(views, { query, bucket }), [views, query, bucket])
  const rows = useMemo(
    () => ledgerRows(filtered, { group, sort, expanded }),
    [filtered, group, sort, expanded],
  )
  const shown = summarize(filtered)

  const status: LedgerStatus =
    state === 'loading'
      ? 'loading'
      : state === 'error'
        ? 'error'
        : state === 'empty'
          ? 'empty'
          : filtered.length === 0
            ? 'filtered'
            : 'ready'

  const setPause = (paused: boolean) => (r: PauseRequest) => {
    const pause = paused ? { until: null, reason: null, since: new Date().toISOString() } : null
    const targets = Array.isArray(r.target) ? r.target : [r.target]
    setLedger((l) => targets.reduce((acc, t) => applyPause(acc, t, pause), l))
    toast.success(`Reminders ${paused ? 'paused' : 'resumed'} for ${r.subject}`)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          value={state}
          onValueChange={(v) => {
            setState(v as DemoState)
          }}
        >
          <TabsList aria-label="Preview ledger state">
            <TabsTrigger value="ready">With data</TabsTrigger>
            <TabsTrigger value="loading">Loading</TabsTrigger>
            <TabsTrigger value="empty">Empty</TabsTrigger>
            <TabsTrigger value="error">Error</TabsTrigger>
          </TabsList>
        </Tabs>
        <span className="flex items-center gap-2">
          <Switch
            id="ledger-large"
            checked={large}
            onCheckedChange={(v) => {
              setLarge(v)
              setLedger(makeDemoLedger(v ? 1000 : undefined))
              setExpanded(new Set())
              setSelection(new Set())
            }}
          />
          <Label htmlFor="ledger-large">1,000 bills (virtualised)</Label>
        </span>
      </div>

      <LedgerToolbar
        query={query}
        onQueryChange={setQuery}
        group={group}
        onGroupChange={setGroup}
        columns={columns}
        onColumnsChange={setColumns}
      />
      <LedgerTable
        rows={state === 'ready' ? rows : []}
        status={status}
        group={group}
        sort={sort}
        onSortChange={setSort}
        columns={columns}
        onToggleParty={(id) => {
          const next = new Set(expanded)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          setExpanded(next)
        }}
        onOpenBill={(id) => {
          const v = views.find((x) => x.bill.id === id)
          toast(`Opens the detail sheet for ${v?.bill.billNo ?? id}`, {
            description: 'See it on the Bills page.',
          })
        }}
        allBillIds={filtered.map((v) => v.bill.id)}
        selection={selection}
        onSelectionChange={setSelection}
        onPause={setPause(true)}
        onResume={setPause(false)}
        onRetry={() => {
          setState('ready')
        }}
        onClearFilters={() => {
          setQuery('')
        }}
        footer={`${shown.billCount.toLocaleString('en-IN')} bills · ${shown.partyCount.toLocaleString('en-IN')} parties · ${formatINRCompact(shown.total)} outstanding`}
      />
    </div>
  )
}
