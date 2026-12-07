import { useWindowVirtualizer } from '@tanstack/react-virtual'
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Copy,
  CornerDownLeft,
  MoreHorizontal,
  PauseCircle,
  Play,
  UserX,
} from 'lucide-react'
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type MutableRefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { toast } from 'sonner'

import { EmptyState, ErrorState, FilteredEmptyState } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip } from '@/components/ui/tooltip'
import { cn } from '@/lib/cn'
import { formatDate, formatINR } from '@/lib/format'

import type { PauseRequest } from '../hooks/usePauseActions'
import {
  type BillView,
  type GroupBy,
  type LedgerRow,
  type PartyView,
  rowBillIds,
  SECTION_TITLE,
  type Sort,
  type SortKey,
} from '../model/ledger'
import { pauseLabel, type Severity } from '../model/schedule'
import type { LedgerColumns } from '../model/view'
import { ChannelGlyphs } from './ChannelGlyphs'
import { ReminderTrack } from './ReminderTrack'

/** Above this many rows the body is window-virtualised. */
export const VIRTUALIZE_ABOVE = 200

export type { Density, LedgerColumns } from '../model/view'

export type LedgerStatus = 'loading' | 'error' | 'empty' | 'filtered' | 'ready'

interface LedgerTableProps {
  rows: LedgerRow[]
  status: LedgerStatus
  group: GroupBy
  sort: Sort
  onSortChange: (sort: Sort) => void
  columns: LedgerColumns
  onToggleParty: (partyId: string) => void
  onOpenBill: (billId: string) => void
  /** The bill whose sheet is open: its row stays highlighted. */
  activeBillId?: string | null
  /** Every bill id in the current filter, for select-all. */
  allBillIds: string[]
  selection: ReadonlySet<string>
  onSelectionChange: (next: Set<string>) => void
  onPause: (request: PauseRequest) => void
  onResume: (request: PauseRequest) => void
  onRetry?: () => void
  retrying?: boolean
  onClearFilters?: () => void
  footer?: ReactNode
  className?: string
}

/* ── Layout ───────────────────────────────────────────────────────────── */

function gridTemplate(columns: LedgerColumns): string {
  return [
    'var(--ledger-col-select)',
    'var(--ledger-col-party)',
    'var(--ledger-col-amount)',
    'var(--ledger-col-track)',
    columns.channels && 'var(--ledger-col-channels)',
    'var(--ledger-col-actions)',
  ]
    .filter(Boolean)
    .join(' ')
}

// Below lg the row folds to two lines: party + amount, then the track.
const ROW_GRID =
  'grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 lg:grid-cols-(--ledger-cols) lg:gap-x-0'
const DESKTOP_ONLY = 'hidden lg:flex'

const EDGE: Record<Severity, string> = {
  none: '',
  due: 'before:bg-due-solid',
  overdue: 'before:bg-overdue-solid',
  late: 'before:bg-late-solid',
  critical: 'before:bg-critical-solid',
}

/* ── Header ───────────────────────────────────────────────────────────── */

function SortHeader({
  label,
  sortKey,
  sort,
  onSortChange,
  align = 'start',
  className,
}: {
  label: string
  sortKey: SortKey
  sort: Sort
  onSortChange: (s: Sort) => void
  align?: 'start' | 'end'
  className?: string
}) {
  const active = sort.key === sortKey
  const Arrow = active && !sort.desc ? ArrowUp : ArrowDown
  return (
    <div
      role="columnheader"
      aria-sort={active ? (sort.desc ? 'descending' : 'ascending') : 'none'}
      className={cn('flex items-center', align === 'end' && 'justify-end', className)}
    >
      <button
        type="button"
        onClick={() => {
          // First click on a new column: amounts and age read best largest-first.
          onSortChange(
            active
              ? { key: sortKey, desc: !sort.desc }
              : { key: sortKey, desc: sortKey !== 'party' },
          )
        }}
        className={cn(
          'group/sort micro-label -mx-1 flex h-6 items-center gap-1 rounded-xs px-1',
          'transition-fast transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-focus',
          active && 'text-ink',
          align === 'end' && 'flex-row-reverse',
        )}
      >
        {label}
        <Arrow
          aria-hidden
          strokeWidth={2.25}
          className={cn(
            'transition-fast size-3 transition-opacity',
            active ? 'opacity-100' : 'opacity-0 group-hover/sort:opacity-60',
          )}
        />
      </button>
    </div>
  )
}

function HeaderRow({
  sort,
  onSortChange,
  columns,
  selectAll,
  selectMode,
  stuck,
}: {
  sort: Sort
  onSortChange: (s: Sort) => void
  columns: LedgerColumns
  selectAll: ReactNode
  selectMode: boolean
  /** Pinned to the top of the viewport: only then does it need the frosted material. */
  stuck: boolean
}) {
  return (
    <div role="rowgroup" className={cn('sticky top-(--sticky-offset) z-10', stuck && 'frosted')}>
      <div
        role="row"
        className={cn(
          ROW_GRID,
          'group/header h-(--ledger-header-height) items-center border-b border-border',
        )}
      >
        <div
          role="columnheader"
          className={cn(
            DESKTOP_ONLY,
            'transition-fast items-center justify-center transition-opacity',
            selectMode
              ? 'opacity-100'
              : 'opacity-0 group-hover/header:opacity-100 focus-within:opacity-100',
          )}
        >
          {selectAll}
        </div>
        <SortHeader
          label="Party"
          sortKey="party"
          sort={sort}
          onSortChange={onSortChange}
          className="pl-1"
        />
        <SortHeader
          label="Amount"
          sortKey="amount"
          sort={sort}
          onSortChange={onSortChange}
          align="end"
          className="pr-6"
        />
        <SortHeader
          label="Reminders"
          sortKey="age"
          sort={sort}
          onSortChange={onSortChange}
          className="hidden lg:flex"
        />
        {columns.channels && (
          <div role="columnheader" className={cn(DESKTOP_ONLY, 'micro-label items-center')}>
            Channels
          </div>
        )}
        <div role="columnheader" className={DESKTOP_ONLY}>
          <span className="sr-only">Actions</span>
        </div>
      </div>
    </div>
  )
}

/* ── Cells ────────────────────────────────────────────────────────────── */

/** The line under a name: bill count or bill no., then pause and contact notes. */
function RowMeta({
  primary,
  pause,
  missing,
}: {
  primary: ReactNode
  pause: string | null
  missing: boolean
}) {
  if (!primary && !pause && !missing) return null
  return (
    <span className="flex min-w-0 items-center gap-3 text-note text-ink-muted">
      {primary && <span className="figures shrink-0">{primary}</span>}
      {pause && (
        <span className="flex min-w-0 items-center gap-1">
          <PauseCircle aria-hidden className="size-3 shrink-0" strokeWidth={2} />
          <span className="truncate">{pause}</span>
        </span>
      )}
      {missing && (
        <span className="flex items-center gap-1 whitespace-nowrap">
          <UserX aria-hidden className="size-3 shrink-0" strokeWidth={2} />
          Missing contact
        </span>
      )}
    </span>
  )
}

function RowActions({
  pauseRequest,
  resumeRequest,
  pauseHint,
  menu,
  tabbable,
}: {
  pauseRequest: (() => void) | null
  resumeRequest: (() => void) | null
  pauseHint?: string
  menu: ReactNode
  /** Only the row holding the roving tab stop puts its controls in the tab order. */
  tabbable: boolean
}) {
  const stop = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
  }
  const tabIndex = tabbable ? 0 : -1
  const button = resumeRequest ? (
    <Button
      size="sm"
      variant="ghost"
      tabIndex={tabIndex}
      className="h-7 px-2"
      onClick={(e) => {
        stop(e)
        resumeRequest()
      }}
    >
      <Play aria-hidden />
      Resume
    </Button>
  ) : pauseRequest ? (
    <Button
      size="sm"
      variant="ghost"
      tabIndex={tabIndex}
      className="h-7 px-2"
      onClick={(e) => {
        stop(e)
        pauseRequest()
      }}
    >
      <PauseCircle aria-hidden />
      Pause
    </Button>
  ) : null
  return (
    // Keyboard users reach these with Tab from the focused row.
    <div
      role="gridcell"
      className={cn(
        DESKTOP_ONLY,
        'transition-fast items-center justify-end gap-0.5 pr-1 opacity-0 transition-opacity',
        'group-focus-within/row:opacity-100 group-hover/row:opacity-100 has-[[data-state=open]]:opacity-100',
      )}
    >
      {pauseHint && button ? <Tooltip content={pauseHint}>{button}</Tooltip> : button}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="icon-sm"
            variant="ghost"
            tabIndex={tabIndex}
            className="size-7"
            aria-label="More actions"
            onClick={stop}
          >
            <MoreHorizontal aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent onClick={stop}>{menu}</DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

function copyBillNo(billNo: string) {
  void navigator.clipboard.writeText(billNo).then(
    () => toast.success(`Copied ${billNo}`),
    () => toast.error('Couldn’t copy to the clipboard.'),
  )
}

/* ── Rows ─────────────────────────────────────────────────────────────── */

interface RowRenderProps {
  focusable: boolean
  selectMode: boolean
  active: boolean
  checked: boolean | 'indeterminate'
  onCheckedChange: () => void
  onActivate: () => void
  onFocus: () => void
  rowRef: (el: HTMLDivElement | null) => void
  style?: CSSProperties
  dataIndex?: number
}

function rowShell(
  { focusable, active, checked, onActivate, onFocus, rowRef, style, dataIndex }: RowRenderProps,
  {
    key,
    level,
    expanded,
    label,
    edge,
    edgeMuted,
    animate,
  }: {
    key: string
    level: number
    expanded?: boolean
    label: string
    edge: Severity
    edgeMuted: boolean
    animate: boolean
  },
) {
  return {
    ref: rowRef,
    role: 'row',
    'data-row-key': key,
    'data-index': dataIndex,
    'aria-level': level,
    'aria-expanded': expanded,
    'aria-selected': checked === true,
    'aria-label': label,
    tabIndex: focusable ? 0 : -1,
    onClick: onActivate,
    onFocus,
    style,
    className: cn(
      ROW_GRID,
      'group/row relative cursor-pointer items-center border-b border-border py-3 lg:h-(--ledger-row-height) lg:py-0',
      'scroll-mt-[calc(var(--sticky-offset)+var(--ledger-header-height))] outline-none',
      'transition-fast transition-colors hover:bg-hover',
      'focus-visible:bg-hover focus-visible:shadow-[inset_0_0_0_2px_var(--focus)]',
      active && 'bg-hover',
      checked === true && 'bg-accent-subtle/60 hover:bg-accent-subtle',
      animate && 'anim-row-in',
      // Severity edge: 2px, inset 6px top and bottom so stacked rows read as separate marks;
      // none when not yet due.
      edge !== 'none' &&
        cn(
          'before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full',
          EDGE[edge],
        ),
      // Only with an edge: a bare `before:` utility creates an in-flow pseudo-element that
      // would take the first grid column and push every cell along.
      edge !== 'none' && edgeMuted && 'before:opacity-40',
    ),
  } as const
}

function SelectCell({
  checked,
  onCheckedChange,
  selectMode,
  label,
}: {
  checked: boolean | 'indeterminate'
  onCheckedChange: () => void
  selectMode: boolean
  label: string
}) {
  return (
    <div role="gridcell" className={cn(DESKTOP_ONLY, 'items-center justify-center')}>
      <Checkbox
        tabIndex={-1}
        onClick={(e) => {
          e.stopPropagation()
        }}
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-label={label}
        className={cn(
          'transition-fast transition-opacity',
          selectMode || checked !== false
            ? 'opacity-100'
            : 'opacity-0 group-hover/row:opacity-100 group-focus-visible/row:opacity-100',
        )}
      />
    </div>
  )
}

function PartyRowView({
  row,
  props,
  columns,
  onPause,
  onResume,
  onToggle,
}: {
  row: Extract<LedgerRow, { kind: 'party' }>
  props: RowRenderProps
  columns: LedgerColumns
  onPause: (r: PauseRequest) => void
  onResume: (r: PauseRequest) => void
  onToggle: () => void
}) {
  const p: PartyView = row.view
  const count = `${String(p.bills.length)} ${p.bills.length === 1 ? 'bill' : 'bills'}`
  const target = { kind: 'party', id: p.party.id } as const
  const request = { target, subject: p.party.name }
  // Every bill paused one by one: the row reads "Paused", so its quick action resumes those bills.
  const billsRequest: PauseRequest | null =
    !p.party.paused && p.pause
      ? {
          target: { kind: 'bills', ids: p.bills.map((b) => b.bill.id) },
          subject: `${count} from ${p.party.name}`,
        }
      : null
  const resumeRequest = p.party.paused ? request : billsRequest
  const single = p.bills.length === 1 ? p.bills[0] : undefined
  const failed = [
    ...new Set(p.bills.filter((b) => !b.pause).flatMap((b) => b.track.failedChannels)),
  ]
  return (
    <div
      {...rowShell(props, {
        key: row.key,
        level: 1,
        // A one-bill party opens its bill: there is nothing to expand.
        expanded: single ? undefined : row.expanded,
        label: `${p.party.name}, ${single ? `bill ${single.bill.billNo}` : count}, ${formatINR(p.total, { whole: true })}`,
        edge: p.severity,
        edgeMuted: p.pause !== null,
        animate: false,
      })}
    >
      <SelectCell
        checked={props.checked}
        onCheckedChange={props.onCheckedChange}
        selectMode={props.selectMode}
        label={`Select all bills from ${p.party.name}`}
      />
      <div role="gridcell" className="flex min-w-0 items-center gap-1 pr-4">
        {single ? (
          <span aria-hidden className="-ml-1 size-6 shrink-0" />
        ) : (
          <button
            type="button"
            tabIndex={-1}
            aria-label={row.expanded ? 'Collapse' : 'Expand'}
            onClick={(e) => {
              e.stopPropagation()
              onToggle()
            }}
            className="-ml-1 grid size-6 shrink-0 place-items-center rounded-xs text-ink-muted hover:bg-sunken hover:text-ink"
          >
            <ChevronRight
              aria-hidden
              className={cn(
                'transition-fast size-4 transition-transform',
                row.expanded && 'rotate-90',
              )}
            />
          </button>
        )}
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium text-ink">{p.party.name}</span>
          <RowMeta
            primary={
              columns.billNo ? (
                single ? (
                  <span className="mono">{single.bill.billNo}</span>
                ) : (
                  count
                )
              ) : null
            }
            pause={p.pause ? pauseLabel(p.pause) : null}
            missing={p.missingContact}
          />
        </div>
      </div>
      <div role="gridcell" className="figures pr-0 text-right text-sm font-medium text-ink lg:pr-6">
        {formatINR(p.total, { whole: true })}
      </div>
      <div role="gridcell" className="col-span-2 mt-2 min-w-0 lg:col-span-1 lg:mt-0">
        <ReminderTrack track={p.worst.track} text="age" tabbable={props.focusable} />
      </div>
      {columns.channels && (
        <div role="gridcell" className={cn(DESKTOP_ONLY, 'items-center')}>
          <ChannelGlyphs party={p.party} channels={p.channels} failed={failed} />
        </div>
      )}
      <RowActions
        tabbable={props.focusable}
        pauseRequest={
          resumeRequest
            ? null
            : () => {
                onPause(request)
              }
        }
        resumeRequest={
          resumeRequest
            ? () => {
                onResume(resumeRequest)
              }
            : null
        }
        menu={
          <>
            {single ? (
              <DropdownMenuItem onSelect={onToggle}>
                <CornerDownLeft aria-hidden />
                Open details
                <DropdownMenuShortcut>↵</DropdownMenuShortcut>
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={onToggle}>
                <ChevronRight aria-hidden />
                {row.expanded ? 'Collapse bills' : 'Show bills'}
                <DropdownMenuShortcut>{row.expanded ? '←' : '→'}</DropdownMenuShortcut>
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            {billsRequest && (
              <DropdownMenuItem
                onSelect={() => {
                  onResume(billsRequest)
                }}
              >
                <Play aria-hidden />
                Resume {count}
              </DropdownMenuItem>
            )}
            {p.party.paused ? (
              <DropdownMenuItem
                onSelect={() => {
                  onResume(request)
                }}
              >
                <Play aria-hidden />
                Resume customer
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                onSelect={() => {
                  onPause(request)
                }}
              >
                <PauseCircle aria-hidden />
                Pause customer…
              </DropdownMenuItem>
            )}
          </>
        }
      />
    </div>
  )
}

function BillRowView({
  row,
  props,
  columns,
  onPause,
  onResume,
  onOpen,
}: {
  row: Extract<LedgerRow, { kind: 'bill' }>
  props: RowRenderProps
  columns: LedgerColumns
  onPause: (r: PauseRequest) => void
  onResume: (r: PauseRequest) => void
  onOpen: () => void
}) {
  const v: BillView = row.view
  const child = row.depth === 1
  const billTarget: PauseRequest = {
    target: { kind: 'bills', ids: [v.bill.id] },
    subject: `bill ${v.bill.billNo}`,
  }
  const partyTarget: PauseRequest = {
    target: { kind: 'party', id: v.party.id },
    subject: v.party.name,
  }
  const resume = v.pause ? (v.pause.scope === 'party' ? partyTarget : billTarget) : null
  // Under a party the track already reads "Paused until …", so the note is for the flat list.
  const notePause = v.pause && !child ? pauseLabel(v.pause.pause) : null
  return (
    <div
      {...rowShell(props, {
        key: row.key,
        level: child ? 2 : 1,
        label: `${v.party.name}, bill ${v.bill.billNo}, ${formatINR(v.bill.amount, { whole: true })}`,
        edge: v.track.severity,
        edgeMuted: v.pause !== null,
        animate: child,
      })}
    >
      <SelectCell
        checked={props.checked}
        onCheckedChange={props.onCheckedChange}
        selectMode={props.selectMode}
        label={`Select bill ${v.bill.billNo}`}
      />
      <div
        role="gridcell"
        className={cn('flex min-w-0 flex-col pr-4', child ? 'pl-(--ledger-indent)' : 'pl-1')}
      >
        {child ? (
          <span className="figures flex min-w-0 items-baseline gap-3 text-xs text-ink-muted">
            <span className="mono truncate text-ink">{v.bill.billNo}</span>
            <span className="shrink-0">Due {formatDate(v.bill.dueDate)}</span>
          </span>
        ) : (
          <span className="truncate text-sm text-ink">{v.party.name}</span>
        )}
        <RowMeta
          primary={!child && columns.billNo ? <span className="mono">{v.bill.billNo}</span> : null}
          pause={notePause}
          missing={!child && v.missingContact}
        />
      </div>
      <div role="gridcell" className="figures text-right text-sm text-ink lg:pr-6">
        {formatINR(v.bill.amount, { whole: true })}
      </div>
      <div role="gridcell" className="col-span-2 mt-2 min-w-0 lg:col-span-1 lg:mt-0">
        <ReminderTrack track={v.track} text="age" tabbable={props.focusable} />
      </div>
      {columns.channels && (
        <div role="gridcell" className={cn(DESKTOP_ONLY, 'items-center')}>
          <ChannelGlyphs
            party={v.party}
            channels={v.channels}
            failed={v.pause ? [] : v.track.failedChannels}
          />
        </div>
      )}
      <RowActions
        tabbable={props.focusable}
        pauseRequest={
          resume
            ? null
            : () => {
                onPause(billTarget)
              }
        }
        resumeRequest={
          resume
            ? () => {
                onResume(resume)
              }
            : null
        }
        pauseHint={
          v.pause?.scope === 'party' ? `Resumes every bill from ${v.party.name}` : undefined
        }
        menu={
          <>
            <DropdownMenuItem onSelect={onOpen}>
              <CornerDownLeft aria-hidden />
              Open details
              <DropdownMenuShortcut>↵</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
                copyBillNo(v.bill.billNo)
              }}
            >
              <Copy aria-hidden />
              Copy bill number
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {resume ? (
              <DropdownMenuItem
                onSelect={() => {
                  onResume(resume)
                }}
              >
                <Play aria-hidden />
                {v.pause?.scope === 'party' ? 'Resume customer' : 'Resume this bill'}
              </DropdownMenuItem>
            ) : (
              <>
                <DropdownMenuItem
                  onSelect={() => {
                    onPause(billTarget)
                  }}
                >
                  <PauseCircle aria-hidden />
                  Pause this bill…
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    onPause(partyTarget)
                  }}
                >
                  <PauseCircle aria-hidden />
                  Pause customer…
                </DropdownMenuItem>
              </>
            )}
          </>
        }
      />
    </div>
  )
}

function SectionRowView({
  row,
  group,
  rowRef,
  style,
  dataIndex,
}: {
  row: Extract<LedgerRow, { kind: 'section' }>
  group: GroupBy
  rowRef: (el: HTMLDivElement | null) => void
  style?: CSSProperties
  dataIndex?: number
}) {
  const noun =
    group === 'party' ? (row.count === 1 ? 'party' : 'parties') : row.count === 1 ? 'bill' : 'bills'
  return (
    <div
      ref={rowRef}
      role="row"
      data-index={dataIndex}
      data-section={row.section}
      style={style}
      className="border-b border-border-strong pt-6 pb-2 first:pt-2"
    >
      <div role="gridcell" className="flex items-baseline justify-between gap-4 pr-1">
        <h2 className="display text-xl text-ink">{SECTION_TITLE[row.section]}</h2>
        <span className="figures text-xs text-ink-muted">
          {row.count.toLocaleString('en-IN')} {noun} · {formatINR(row.total, { whole: true })}
        </span>
      </div>
    </div>
  )
}

/* ── Skeleton ─────────────────────────────────────────────────────────── */

const SKELETON_WIDTHS = ['w-44', 'w-36', 'w-52', 'w-40', 'w-32', 'w-48', 'w-40', 'w-36']

function SkeletonRows({ columns }: { columns: LedgerColumns }) {
  return (
    <div aria-hidden>
      {SKELETON_WIDTHS.map((w, i) => (
        <div
          key={i}
          className={cn(ROW_GRID, 'h-(--ledger-row-height) items-center border-b border-border')}
        >
          <div className={DESKTOP_ONLY} />
          <div className="flex flex-col gap-1.5 pl-7">
            <Skeleton className={cn('h-3.5', w)} />
            <Skeleton className="h-2.5 w-14" />
          </div>
          <div className="flex justify-end lg:pr-6">
            <Skeleton className="h-3.5 w-20" />
          </div>
          <div className="hidden items-center gap-3 lg:flex">
            <Skeleton className="h-1 w-(--track-width) rounded-full" />
            <Skeleton className="h-3 w-20" />
          </div>
          {columns.channels && (
            <div className={cn(DESKTOP_ONLY, 'gap-2')}>
              <Skeleton className="size-4" />
              <Skeleton className="size-4" />
            </div>
          )}
          <div className={DESKTOP_ONLY} />
        </div>
      ))}
    </div>
  )
}

/* ── Bodies ───────────────────────────────────────────────────────────── */

type RenderRow = (row: LedgerRow, index: number, extra: Partial<RowRenderProps>) => ReactNode

function PlainBody({ rows, renderRow }: { rows: LedgerRow[]; renderRow: RenderRow }) {
  return <>{rows.map((row, i) => renderRow(row, i, {}))}</>
}

function VirtualBody({
  rows,
  renderRow,
  scrollToRef,
}: {
  rows: LedgerRow[]
  renderRow: RenderRow
  scrollToRef: MutableRefObject<((index: number) => void) | null>
}) {
  const bodyRef = useRef<HTMLDivElement>(null)
  const [scrollMargin, setScrollMargin] = useState(0)

  useLayoutEffect(() => {
    const el = bodyRef.current
    if (!el) return
    // The body's distance from the top of the document moves as content above it loads.
    const ro = new ResizeObserver(() => {
      setScrollMargin(el.getBoundingClientRect().top + window.scrollY)
    })
    ro.observe(document.body)
    return () => {
      ro.disconnect()
    }
  }, [])

  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: () => 52,
    overscan: 12,
    scrollMargin,
    getItemKey: (i) => rows[i]?.key ?? i,
  })

  useEffect(() => {
    scrollToRef.current = (index) => {
      virtualizer.scrollToIndex(index, { align: 'auto' })
    }
    return () => {
      scrollToRef.current = null
    }
  }, [virtualizer, scrollToRef])

  return (
    <div ref={bodyRef} className="relative" style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map((item) => {
        const row = rows[item.index]
        if (!row) return null
        return renderRow(row, item.index, {
          dataIndex: item.index,
          style: {
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            transform: `translateY(${String(item.start - virtualizer.options.scrollMargin)}px)`,
          },
          rowRef: virtualizer.measureElement,
        })
      })}
    </div>
  )
}

/* ── Table ────────────────────────────────────────────────────────────── */

const isTyping = (el: EventTarget) =>
  el instanceof HTMLElement &&
  (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))

/**
 * The Outstanding bills ledger. No card: hairline rows straight on the canvas, a sticky
 * micro-label header, severity as a 2px left edge, the reminder track as the status.
 * A treegrid when grouped by party, a grid when flat.
 */
export function LedgerTable({
  rows,
  status,
  group,
  sort,
  onSortChange,
  columns,
  onToggleParty,
  onOpenBill,
  activeBillId,
  allBillIds,
  selection,
  onSelectionChange,
  onPause,
  onResume,
  onRetry,
  retrying,
  onClearFilters,
  footer,
  className,
}: LedgerTableProps) {
  const [focusKey, setFocusKey] = useState<string | null>(null)
  const rowEls = useRef(new Map<string, HTMLDivElement>())
  const scrollToRef = useRef<((index: number) => void) | null>(null)
  const virtual = rows.length > VIRTUALIZE_ABOVE
  const selectMode = selection.size > 0

  // The header is frosted only while it's pinned: a sentinel just above it scrolls away.
  const sentinel = useRef<HTMLDivElement>(null)
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const el = sentinel.current
    if (!el) return
    const offset = parseFloat(getComputedStyle(el).getPropertyValue('--sticky-offset')) || 0
    const io = new IntersectionObserver(
      ([entry]) => {
        setStuck(entry ? !entry.isIntersecting && entry.boundingClientRect.top < offset : false)
      },
      { rootMargin: `-${String(offset)}px 0px 0px 0px` },
    )
    io.observe(el)
    return () => {
      io.disconnect()
    }
  }, [])

  // Section headings are landmarks, not stops: keyboard focus moves between data rows.
  const isData = (r: LedgerRow | undefined) => r !== undefined && r.kind !== 'section'
  // The roving tab stop: the last focused row, or the first data row.
  const tabKey = rows.some((r) => r.key === focusKey) ? focusKey : (rows.find(isData)?.key ?? null)

  const allSelected = allBillIds.length > 0 && allBillIds.every((id) => selection.has(id))
  const someSelected = !allSelected && allBillIds.some((id) => selection.has(id))

  const toggleIds = (ids: string[]) => {
    const next = new Set(selection)
    const all = ids.every((id) => next.has(id))
    for (const id of ids) {
      if (all) next.delete(id)
      else next.add(id)
    }
    onSelectionChange(next)
  }

  const checkedFor = (row: LedgerRow): boolean | 'indeterminate' => {
    const ids = rowBillIds(row)
    const n = ids.filter((id) => selection.has(id)).length
    return n === 0 ? false : n === ids.length ? true : 'indeterminate'
  }

  const activate = (row: LedgerRow) => {
    if (row.kind === 'section') return
    if (row.kind === 'bill') {
      onOpenBill(row.view.bill.id)
      return
    }
    const only = row.view.bills.length === 1 ? row.view.bills[0] : undefined
    if (only) onOpenBill(only.bill.id)
    else onToggleParty(row.view.party.id)
  }

  /** Focus the nearest data row at or beyond `index`, moving in `step` direction. */
  const focusRow = (index: number, step: 1 | -1 = 1) => {
    let i = Math.max(0, Math.min(index, rows.length - 1))
    while (rows[i] && !isData(rows[i])) i += step
    if (!rows[i]) {
      i = Math.max(0, Math.min(index, rows.length - 1))
      while (rows[i] && !isData(rows[i])) i -= step
    }
    const row = rows[i]
    if (!row || !isData(row)) return
    setFocusKey(row.key)
    scrollToRef.current?.(rows.indexOf(row))
    requestAnimationFrame(() => {
      const el = rowEls.current.get(row.key)
      if (!el) return
      el.focus({ preventScroll: true })
      el.scrollIntoView({ block: 'nearest' })
    })
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return
    const rowEl = (e.target as HTMLElement).closest<HTMLElement>('[data-row-key]')
    const index = rowEl ? rows.findIndex((r) => r.key === rowEl.dataset.rowKey) : -1
    const row = rows[index]
    if (!row) return
    const onRow = e.target === rowEl
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key

    switch (key) {
      case 'ArrowDown':
      case 'j':
        focusRow(index + 1)
        break
      case 'ArrowUp':
      case 'k':
        focusRow(index - 1, -1)
        break
      case 'Home':
        focusRow(0)
        break
      case 'End':
        focusRow(rows.length - 1, -1)
        break
      case 'Enter':
        if (!onRow) return
        activate(row)
        break
      case 'x':
        if (!onRow) return
        toggleIds(rowBillIds(row))
        break
      case 'ArrowRight':
        if (row.kind === 'party' && row.view.bills.length > 1) {
          if (!row.expanded) onToggleParty(row.view.party.id)
          else focusRow(index + 1)
        }
        break
      case 'ArrowLeft':
        if (row.kind === 'party' && row.expanded) onToggleParty(row.view.party.id)
        else if (row.kind === 'bill' && row.parentKey) {
          focusRow(rows.findIndex((r) => r.key === row.parentKey))
        }
        break
      case 'Escape':
        if (!selectMode) return
        onSelectionChange(new Set())
        break
      default:
        return
    }
    e.preventDefault()
  }

  const renderRow: RenderRow = (row, _index, extra) => {
    if (row.kind === 'section') {
      return (
        <SectionRowView
          key={row.key}
          row={row}
          group={group}
          rowRef={extra.rowRef ?? (() => undefined)}
          style={extra.style}
          dataIndex={extra.dataIndex}
        />
      )
    }
    const only = row.kind === 'party' && row.view.bills.length === 1 ? row.view.bills[0] : undefined
    const props: RowRenderProps = {
      focusable: row.key === tabKey,
      selectMode,
      active:
        activeBillId != null &&
        ((row.kind === 'bill' && row.view.bill.id === activeBillId) ||
          only?.bill.id === activeBillId),
      checked: checkedFor(row),
      onCheckedChange: () => {
        toggleIds(rowBillIds(row))
      },
      onActivate: () => {
        activate(row)
      },
      onFocus: () => {
        setFocusKey(row.key)
      },
      ...extra,
      rowRef: (el) => {
        if (el) rowEls.current.set(row.key, el)
        else rowEls.current.delete(row.key)
        extra.rowRef?.(el)
      },
    }
    return row.kind === 'party' ? (
      <PartyRowView
        key={row.key}
        row={row}
        props={props}
        columns={columns}
        onPause={onPause}
        onResume={onResume}
        onToggle={() => {
          if (only) onOpenBill(only.bill.id)
          else onToggleParty(row.view.party.id)
        }}
      />
    ) : (
      <BillRowView
        key={row.key}
        row={row}
        props={props}
        columns={columns}
        onPause={onPause}
        onResume={onResume}
        onOpen={() => {
          onOpenBill(row.view.bill.id)
        }}
      />
    )
  }

  const selectAll = (
    <Checkbox
      checked={allSelected ? true : someSelected ? 'indeterminate' : false}
      disabled={status !== 'ready'}
      onCheckedChange={() => {
        onSelectionChange(allSelected ? new Set() : new Set(allBillIds))
      }}
      aria-label={allSelected ? 'Clear selection' : 'Select every bill in this view'}
    />
  )

  let body: ReactNode
  switch (status) {
    case 'loading':
      body = <SkeletonRows columns={columns} />
      break
    case 'error':
      body = (
        <ErrorState
          compact
          title="Tally not reachable"
          description="We couldn’t load bills from the last sync. Check that Tally is open and the connector is running."
          onRetry={onRetry}
          retrying={retrying}
        />
      )
      break
    case 'empty':
      body = (
        <EmptyState
          compact
          title="Nothing outstanding"
          description="Every synced bill is paid. New bills from Tally appear here after the next sync."
        />
      )
      break
    case 'filtered':
      body = <FilteredEmptyState noun="bills" onClear={onClearFilters} />
      break
    case 'ready':
      body = virtual ? (
        <VirtualBody rows={rows} renderRow={renderRow} scrollToRef={scrollToRef} />
      ) : (
        <PlainBody rows={rows} renderRow={renderRow} />
      )
  }

  return (
    <div
      className={cn(
        'min-w-0',
        columns.density === 'compact' && '[--ledger-row-height:var(--ledger-row-height-compact)]',
        className,
      )}
      style={{ '--ledger-cols': gridTemplate(columns) } as CSSProperties}
    >
      <div
        role={group === 'party' ? 'treegrid' : 'grid'}
        aria-label="Outstanding bills"
        aria-multiselectable
        aria-busy={status === 'loading' || undefined}
        aria-rowcount={status === 'ready' ? rows.length + 1 : undefined}
        onKeyDown={onKeyDown}
      >
        <div ref={sentinel} aria-hidden className="h-px" />
        <HeaderRow
          sort={sort}
          onSortChange={onSortChange}
          columns={columns}
          stuck={stuck}
          selectAll={selectAll}
          selectMode={selectMode}
        />
        <div role="rowgroup">{body}</div>
      </div>
      {footer && status === 'ready' && footer}
    </div>
  )
}
