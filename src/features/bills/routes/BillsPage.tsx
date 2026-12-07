import { motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'

import {
  AgeingBar,
  type AgeingSegment,
  Kpi,
  KpiBand,
  PageHeader,
  Pagination,
  RelativeDate,
} from '@/components/shared'
import { AGEING_BUCKETS, AGEING_LABEL, AGEING_TONE, type AgeingBucket } from '@/lib/ageing'
import { cn } from '@/lib/cn'
import { formatINRCompact, todayInOrg } from '@/lib/format'
import { usePersistentState } from '@/lib/hooks'
import { pageVariants } from '@/lib/motion'

import { useLedger } from '../api'
import { BillSheet } from '../components/BillSheet'
import { BulkBar } from '../components/BulkBar'
import { CondensedBar } from '../components/CondensedBar'
import { type LedgerColumns, type LedgerStatus, LedgerTable } from '../components/LedgerTable'
import { LedgerToolbar } from '../components/LedgerToolbar'
import { useLedgerUrlState } from '../hooks/useLedgerUrlState'
import { usePauseActions } from '../hooks/usePauseActions'
import {
  attentionParties,
  buildBillViews,
  filterBills,
  ledgerRows,
  pageRows,
  summarize,
} from '../model/ledger'
import { DEFAULT_COLUMNS } from '../model/view'

const isColumns = (v: unknown): v is LedgerColumns =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as LedgerColumns).billNo === 'boolean' &&
  typeof (v as LedgerColumns).channels === 'boolean' &&
  ((v as LedgerColumns).density === 'comfortable' || (v as LedgerColumns).density === 'compact')

/** True once the element has scrolled up past the top of the viewport. */
function useScrolledPast<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [past, setPast] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([entry]) => {
      setPast(entry ? !entry.isIntersecting && entry.boundingClientRect.top < 0 : false)
    })
    io.observe(el)
    return () => {
      io.disconnect()
    }
  }, [])
  return [ref, past] as const
}

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`

/** Outstanding bills: the quality bar for every other screen. */
export function Component() {
  const ledger = useLedger()
  const [url, act] = useLedgerUrlState()
  const [columns, setColumns] = usePersistentState('ledger.columns', DEFAULT_COLUMNS, isColumns)
  const [selection, setSelection] = useState<Set<string>>(() => new Set())
  const pauses = usePauseActions()
  const today = todayInOrg()

  const views = useMemo(
    () => (ledger.data ? buildBillViews(ledger.data, today) : []),
    [ledger.data, today],
  )
  const summary = useMemo(() => summarize(views), [views])
  const attention = useMemo(() => attentionParties(views), [views])
  const filtered = useMemo(
    () =>
      filterBills(views, {
        query: url.query,
        bucket: url.bucket,
        parties: url.attention ? attention.ids : null,
        partyId: url.partyId,
        statuses: url.statuses,
        amountMin: url.amountMin,
        amountMax: url.amountMax,
      }),
    [
      views,
      url.query,
      url.bucket,
      url.attention,
      attention.ids,
      url.partyId,
      url.statuses,
      url.amountMin,
      url.amountMax,
    ],
  )
  const shown = useMemo(() => summarize(filtered), [filtered])
  const partyOptions = useMemo(
    () =>
      ledger.data
        ? [...ledger.data.parties]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((p) => ({ id: p.id, name: p.name }))
        : [],
    [ledger.data],
  )
  const allRows = useMemo(
    () => ledgerRows(filtered, { group: url.group, sort: url.sort, expanded: url.expanded }),
    [filtered, url.group, url.sort, url.expanded],
  )
  const paged = useMemo(() => pageRows(allRows, url.page), [allRows, url.page])
  const rows = paged.rows
  const [kpiEnd, condensed] = useScrolledPast<HTMLDivElement>()
  const allBillIds = useMemo(() => filtered.map((v) => v.bill.id), [filtered])

  // Selection only ever counts bills that are on screen.
  const visibleSelection = useMemo(
    () => new Set(allBillIds.filter((id) => selection.has(id))),
    [allBillIds, selection],
  )
  const resumableIds = filtered
    .filter((v) => visibleSelection.has(v.bill.id) && v.pause?.scope === 'bill')
    .map((v) => v.bill.id)

  useEffect(() => {
    if (visibleSelection.size === 0) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[role=dialog]')) {
        setSelection(new Set())
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [visibleSelection.size])

  const status: LedgerStatus = ledger.isPending
    ? 'loading'
    : ledger.isError
      ? 'error'
      : views.length === 0
        ? 'empty'
        : filtered.length === 0
          ? 'filtered'
          : 'ready'
  const loading = status === 'loading'

  const segments: AgeingSegment<AgeingBucket>[] = AGEING_BUCKETS.map((id) => ({
    id,
    label: AGEING_LABEL[id],
    amount: summary.buckets[id].amount,
    count: summary.buckets[id].count,
    tone: AGEING_TONE[id],
  }))

  const sheetView = url.billId ? (views.find((v) => v.bill.id === url.billId) ?? null) : null
  // Keep showing the last bill while the sheet animates closed.
  const [lastSheetView, setLastSheetView] = useState(sheetView)
  if (sheetView && sheetView !== lastSheetView) setLastSheetView(sheetView)
  const isFiltered =
    url.query !== '' ||
    url.bucket !== null ||
    url.attention ||
    url.partyId !== null ||
    url.statuses.size > 0 ||
    url.amountMin !== null ||
    url.amountMax !== null
  const attentionLabel = url.attention
    ? 'Show every party'
    : `Show only the ${plural(attention.ids.size, 'party', 'parties')} that need attention`

  const syncNow = (
    <button
      type="button"
      disabled={ledger.isFetching}
      onClick={() => {
        void ledger.refetch()
      }}
      className={cn(
        'shrink-0 rounded-xs text-sm font-medium text-ink underline-offset-4 outline-none',
        'transition-fast transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-focus',
        'disabled:cursor-default disabled:text-ink-muted disabled:no-underline',
      )}
    >
      {ledger.isRefetching ? 'Syncing…' : 'Sync now'}
    </button>
  )

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      // The table's column headers pin beneath the condensed bar (md and up).
      className="md:[--sticky-offset:var(--condensed-bar-height)]"
    >
      <CondensedBar
        visible={condensed && !loading}
        title="Outstanding bills"
        summary={`${formatINRCompact(summary.total)} · ${attention.ids.size.toLocaleString('en-IN')} need attention`}
        summaryPressed={url.attention}
        summaryLabel={attentionLabel}
        onSummaryClick={() => {
          act.setAttention(!url.attention)
        }}
        query={url.query}
        onQueryChange={act.setQuery}
        sync={syncNow}
      />
      <PageHeader
        title="Outstanding bills"
        meta={
          <span className="flex items-center gap-2" aria-live="polite">
            <span
              aria-hidden
              className={cn(
                'size-1.5 rounded-full',
                ledger.isError ? 'bg-critical-solid' : 'bg-success-solid',
              )}
            />
            {ledger.isError ? (
              <span>Tally not reachable</span>
            ) : (
              <span>
                Synced from Tally <RelativeDate value={ledger.data?.syncedAt} fallback="…" />
              </span>
            )}
            <span aria-hidden>·</span>
            {syncNow}
          </span>
        }
      />

      <KpiBand label="Collections summary" plain>
        <Kpi
          label="Outstanding"
          loading={loading}
          value={formatINRCompact(summary.total)}
          meta={`${plural(summary.billCount, 'bill')} · ${plural(summary.partyCount, 'party', 'parties')}`}
        />
        <Kpi
          label="Due this week"
          tone="due"
          loading={loading}
          value={formatINRCompact(summary.dueThisWeek.amount)}
          meta={plural(summary.dueThisWeek.count, 'bill')}
        />
        <Kpi
          label="Needs attention"
          tone="critical"
          loading={loading}
          value={attention.ids.size.toLocaleString('en-IN')}
          meta={`${String(attention.call)} need a call · ${String(attention.noContact)} no contact`}
          action={{
            pressed: url.attention,
            label: attentionLabel,
            onClick: () => {
              act.setAttention(!url.attention)
            },
          }}
        />
        <Kpi
          label="Paused"
          loading={loading}
          muted
          value={formatINRCompact(summary.paused.amount)}
          meta={plural(summary.paused.count, 'bill')}
        />
      </KpiBand>
      <div ref={kpiEnd} aria-hidden />

      <section aria-label="Ageing" className="mt-4">
        <h2 className="micro-label mb-2">Ageing</h2>
        <AgeingBar
          segments={segments}
          selected={url.bucket}
          onSelectedChange={act.setBucket}
          loading={loading}
          label="Filter bills by age"
        />
      </section>

      <section aria-label="Bills" className="mt-5">
        <LedgerToolbar
          query={url.query}
          onQueryChange={act.setQuery}
          searchShortcut={!condensed}
          filters={{
            partyId: url.partyId,
            statuses: url.statuses,
            amountMin: url.amountMin,
            amountMax: url.amountMax,
          }}
          onFiltersChange={act.setFilters}
          parties={partyOptions}
          group={url.group}
          onGroupChange={act.setGroup}
          columns={columns}
          onColumnsChange={setColumns}
          className="mb-1"
        />
        <LedgerTable
          rows={rows}
          status={status}
          group={url.group}
          sort={url.sort}
          onSortChange={act.setSort}
          columns={columns}
          onToggleParty={(id) => {
            const next = new Set(url.expanded)
            if (next.has(id)) next.delete(id)
            else next.add(id)
            act.setExpanded(next)
          }}
          onOpenBill={act.openBill}
          activeBillId={url.billId}
          allBillIds={allBillIds}
          selection={visibleSelection}
          onSelectionChange={setSelection}
          onPause={pauses.requestPause}
          onResume={pauses.resume}
          onRetry={() => {
            void ledger.refetch()
          }}
          retrying={ledger.isRefetching}
          onClearFilters={act.clearFilters}
          footer={
            <Pagination
              page={paged.page}
              pageCount={paged.pageCount}
              from={paged.from}
              to={paged.to}
              total={paged.total}
              noun={url.group === 'party' ? 'parties' : 'bills'}
              onPageChange={(p) => {
                act.setPage(p)
                // New page: back to the top of the table, below the pinned bars.
                document
                  .querySelector('[aria-label="Bills"]')
                  ?.scrollIntoView({ block: 'start', behavior: 'instant' })
              }}
              extra={
                <>
                  {url.group === 'party' &&
                    ` · ${plural(shown.billCount, 'bill')}${isFiltered ? ` of ${plural(summary.billCount, 'bill')}` : ''}`}
                  {' · '}
                  {formatINRCompact(shown.total)} outstanding
                </>
              }
            />
          }
        />
      </section>

      <BulkBar
        count={visibleSelection.size}
        resumable={resumableIds.length}
        onPause={() => {
          pauses.requestPause({
            target: { kind: 'bills', ids: [...visibleSelection] },
            subject: plural(visibleSelection.size, 'bill'),
            onDone: () => {
              setSelection(new Set())
            },
          })
        }}
        onResume={() => {
          pauses.resume({
            target: { kind: 'bills', ids: resumableIds },
            subject: plural(resumableIds.length, 'bill'),
            onDone: () => {
              setSelection(new Set())
            },
          })
        }}
        onClear={() => {
          setSelection(new Set())
        }}
      />

      <BillSheet
        open={url.billId !== null}
        onOpenChange={(open) => {
          if (!open) act.openBill(null)
        }}
        view={url.billId ? sheetView : lastSheetView}
        loading={loading}
        notFound={!loading && url.billId !== null && !sheetView}
        syncedAt={ledger.data?.syncedAt ?? null}
        onPause={pauses.requestPause}
        onResume={pauses.resume}
      />

      {pauses.dialog}
    </motion.div>
  )
}
