import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnFiltersState,
  type OnChangeFn,
  type PaginationState,
  type Row,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table'
import { motion } from 'framer-motion'
import { Inbox, Search, X } from 'lucide-react'
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/cn'
import { rowVariants, STAGGER_ROWS } from '@/lib/motion'

import { EmptyState, ErrorState, FilteredEmptyState } from '../EmptyState'
import { DataTablePagination } from './DataTablePagination'
import { DataTableViewOptions } from './DataTableViewOptions'
import type { Density } from './types'

const MotionRow = motion.create(TableRow)
const SKELETON_ROWS = 8

export interface DataTableProps<TData> {
  /** Accessible name for the grid, e.g. "Outstanding bills". */
  label: string
  /** Plural noun used in counts and empty states, e.g. "bills". */
  noun?: string
  columns: ColumnDef<TData>[]
  data: TData[] | undefined
  getRowId: (row: TData) => string

  isLoading?: boolean
  isError?: boolean
  isRetrying?: boolean
  onRetry?: () => void
  /** Shown when there is no data at all (not filtered). Include a next action. */
  emptyState?: ReactNode

  onRowClick?: (row: TData) => void
  /** Highlights the row whose detail sheet is open. */
  activeRowId?: string | null

  enableRowSelection?: boolean | ((row: Row<TData>) => boolean)
  /** Rendered in the toolbar while rows are selected. */
  bulkActions?: (rows: TData[], clearSelection: () => void) => ReactNode

  searchable?: boolean
  searchPlaceholder?: string
  /** Controlled search (e.g. synced to the URL). */
  globalFilter?: string
  onGlobalFilterChange?: (value: string) => void
  columnFilters?: ColumnFiltersState
  onColumnFiltersChange?: OnChangeFn<ColumnFiltersState>
  /** Filter controls rendered beside search. */
  filters?: ReactNode
  /** True when filters outside the table (e.g. URL filters applied upstream) are active. */
  isFiltered?: boolean
  onClearFilters?: () => void

  initialSorting?: SortingState
  initialColumnVisibility?: VisibilityState
  pageSize?: number
  density?: Density
  /** Scroll container height, so the header can stick. */
  maxHeight?: string
  disabled?: boolean
  className?: string
}

export function DataTable<TData>({
  label,
  noun = 'rows',
  columns,
  data,
  getRowId,
  isLoading = false,
  isError = false,
  isRetrying = false,
  onRetry,
  emptyState,
  onRowClick,
  activeRowId,
  enableRowSelection = false,
  bulkActions,
  searchable = true,
  searchPlaceholder = 'Search',
  globalFilter: globalFilterProp,
  onGlobalFilterChange,
  columnFilters: columnFiltersProp,
  onColumnFiltersChange,
  filters,
  isFiltered = false,
  onClearFilters,
  initialSorting = [],
  initialColumnVisibility = {},
  pageSize = 25,
  density = 'comfortable',
  maxHeight = 'calc(100dvh - 260px)',
  disabled = false,
  className,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>(initialSorting)
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(initialColumnVisibility)
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize })
  const [innerGlobalFilter, setInnerGlobalFilter] = useState('')
  const [innerColumnFilters, setInnerColumnFilters] = useState<ColumnFiltersState>([])

  const globalFilter = globalFilterProp ?? innerGlobalFilter
  const setGlobalFilter = (value: string) => {
    setPagination((p) => ({ ...p, pageIndex: 0 }))
    if (onGlobalFilterChange) onGlobalFilterChange(value)
    else setInnerGlobalFilter(value)
  }
  const columnFilters = columnFiltersProp ?? innerColumnFilters

  // TanStack Table returns unstable functions by design; the React Compiler skips this
  // component, which is what we want. Rows are cheap and data is client-side.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data ?? [],
    columns,
    getRowId,
    state: { sorting, columnVisibility, rowSelection, pagination, globalFilter, columnFilters },
    enableRowSelection,
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onPaginationChange: setPagination,
    onGlobalFilterChange: (v: string) => {
      setGlobalFilter(v)
    },
    onColumnFiltersChange: onColumnFiltersChange ?? setInnerColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    autoResetPageIndex: false,
  })

  // ── Keyboard navigation: one tab stop for the body, arrows move between rows. ──
  const rows = table.getRowModel().rows
  const [focusIndex, setFocusIndex] = useState(0)
  const rowEls = useRef<(HTMLTableRowElement | null)[]>([])
  const rovingIndex = Math.max(0, Math.min(focusIndex, rows.length - 1))

  const moveFocus = (next: number) => {
    const clamped = Math.max(0, Math.min(next, rows.length - 1))
    setFocusIndex(clamped)
    rowEls.current[clamped]?.focus()
  }

  const onRowKeyDown = (e: KeyboardEvent<HTMLTableRowElement>, index: number, row: Row<TData>) => {
    if (e.target !== e.currentTarget) return // let inner controls handle their own keys
    switch (e.key) {
      case 'ArrowDown':
      case 'j':
        e.preventDefault()
        moveFocus(index + 1)
        break
      case 'ArrowUp':
      case 'k':
        e.preventDefault()
        moveFocus(index - 1)
        break
      case 'Home':
        e.preventDefault()
        moveFocus(0)
        break
      case 'End':
        e.preventDefault()
        moveFocus(rows.length - 1)
        break
      case 'Enter':
        e.preventDefault()
        onRowClick?.(row.original)
        break
      case ' ':
      case 'x':
        if (row.getCanSelect()) {
          e.preventDefault()
          row.toggleSelected()
        }
        break
    }
  }

  // ── First-load stagger only. Rows mounted later (paging, filtering) appear instantly. ──
  const [staggerDone, setStaggerDone] = useState(false)
  const lastStaggered = Math.min(rows.length - 1, STAGGER_ROWS)

  // ── Derived state ──
  const visibleColumns = table.getVisibleLeafColumns()
  const colSpan = visibleColumns.length
  const hasData = (data?.length ?? 0) > 0
  const filteredCount = table.getFilteredRowModel().rows.length
  const searchActive = globalFilter.trim().length > 0 || columnFilters.length > 0
  const selectedRows = table.getFilteredSelectedRowModel().rows
  const clearSelection = () => {
    table.resetRowSelection()
  }
  const clearAllFilters = () => {
    setGlobalFilter('')
    table.resetColumnFilters()
    onClearFilters?.()
  }

  const toolbarDisabled = disabled || isLoading || isError || !hasData
  const showToolbar = searchable || filters != null || bulkActions != null
  const bulkMode = selectedRows.length > 0 && bulkActions != null

  const renderBody = (): ReactNode => {
    if (isError) {
      return (
        <TableRow className="hover:bg-transparent">
          <TableCell colSpan={colSpan} className="h-auto">
            <ErrorState compact onRetry={onRetry} retrying={isRetrying} />
          </TableCell>
        </TableRow>
      )
    }
    if (isLoading) {
      return Array.from({ length: SKELETON_ROWS }, (_, i) => (
        <TableRow key={`sk-${String(i)}`} aria-hidden className="hover:bg-transparent">
          {visibleColumns.map((col) => (
            <TableCell key={col.id}>
              <Skeleton
                className={cn(
                  'h-3.5',
                  col.columnDef.meta?.skeletonWidth ?? (i % 2 ? 'w-20' : 'w-28'),
                  col.columnDef.meta?.align === 'right' && 'ml-auto',
                  col.id === '__select' && 'size-4 w-4',
                )}
              />
            </TableCell>
          ))}
        </TableRow>
      ))
    }
    if (!hasData) {
      return (
        <TableRow className="hover:bg-transparent">
          <TableCell colSpan={colSpan} className="h-auto">
            {emptyState ?? (
              <EmptyState
                compact
                icon={Inbox}
                title={`No ${noun} yet`}
                description="They’ll show up here once they exist."
              />
            )}
          </TableCell>
        </TableRow>
      )
    }
    if (filteredCount === 0 || rows.length === 0) {
      return (
        <TableRow className="hover:bg-transparent">
          <TableCell colSpan={colSpan} className="h-auto">
            <FilteredEmptyState noun={noun} onClear={clearAllFilters} />
          </TableCell>
        </TableRow>
      )
    }
    return rows.map((row, i) => {
      const interactive = onRowClick != null || row.getCanSelect()
      return (
        <MotionRow
          key={row.id}
          ref={(el: HTMLTableRowElement | null) => {
            rowEls.current[i] = el
          }}
          custom={i}
          variants={rowVariants}
          initial={staggerDone ? false : 'initial'}
          animate="animate"
          onAnimationComplete={
            i === lastStaggered && !staggerDone
              ? () => {
                  setStaggerDone(true)
                }
              : undefined
          }
          data-state={row.getIsSelected() ? 'selected' : undefined}
          data-active={row.id === activeRowId || undefined}
          aria-selected={row.getCanSelect() ? row.getIsSelected() : undefined}
          tabIndex={interactive ? (i === rovingIndex ? 0 : -1) : undefined}
          onFocus={() => {
            setFocusIndex(i)
          }}
          onKeyDown={(e: KeyboardEvent<HTMLTableRowElement>) => {
            onRowKeyDown(e, i, row)
          }}
          onClick={
            onRowClick
              ? () => {
                  onRowClick(row.original)
                }
              : undefined
          }
          className={cn(
            onRowClick && 'cursor-pointer',
            // Browsers don't paint box-shadow on <tr>, so the indicator lives on the first cell.
            'outline-none focus-visible:bg-hover',
            'focus-visible:[&>td:first-child]:shadow-[inset_3px_0_0_var(--focus)]',
            'data-[active=true]:bg-sunken data-[active=true]:[&>td:first-child]:shadow-[inset_3px_0_0_var(--accent)]',
          )}
        >
          {row.getVisibleCells().map((cell) => {
            const meta = cell.column.columnDef.meta
            return (
              <TableCell
                key={cell.id}
                className={cn(
                  meta?.align === 'right' && 'text-right',
                  meta?.align === 'center' && 'text-center',
                  meta?.cellClassName,
                )}
              >
                {flexRender(cell.column.columnDef.cell, cell.getContext())}
              </TableCell>
            )
          })}
        </MotionRow>
      )
    })
  }

  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded-md border border-border bg-surface shadow-xs',
        disabled && 'pointer-events-none opacity-60',
        className,
      )}
      aria-disabled={disabled || undefined}
    >
      {showToolbar && (
        <div className="flex min-h-14 flex-wrap items-center gap-2 border-b border-border px-3 py-2.5">
          {bulkMode ? (
            <div
              className="flex w-full flex-wrap items-center gap-2"
              role="toolbar"
              aria-label="Bulk actions"
            >
              <span className="tabular pl-1 text-sm font-medium text-ink">
                {selectedRows.length} selected
              </span>
              <span className="h-4 w-px bg-border" aria-hidden />
              {bulkActions(
                selectedRows.map((r) => r.original),
                clearSelection,
              )}
              <Button variant="ghost" size="sm" className="ml-auto" onClick={clearSelection}>
                Clear selection
              </Button>
            </div>
          ) : (
            <>
              {searchable && (
                <div className="w-full sm:w-64">
                  <Input
                    type="search"
                    aria-label={`Search ${noun}`}
                    placeholder={searchPlaceholder}
                    leading={<Search />}
                    value={globalFilter}
                    disabled={toolbarDisabled}
                    onChange={(e) => {
                      setGlobalFilter(e.target.value)
                    }}
                    className="h-(--control-height-sm) [&::-webkit-search-cancel-button]:hidden"
                    trailing={
                      globalFilter ? (
                        <button
                          type="button"
                          aria-label="Clear search"
                          className="grid size-6 place-items-center rounded-xs text-ink-muted hover:bg-sunken hover:text-ink focus-visible:outline-2 focus-visible:outline-focus"
                          onClick={() => {
                            setGlobalFilter('')
                          }}
                        >
                          <X className="size-3.5" aria-hidden />
                        </button>
                      ) : undefined
                    }
                  />
                </div>
              )}
              {filters}
              {(searchActive || isFiltered) && (
                <Button variant="ghost" size="sm" onClick={clearAllFilters}>
                  Reset
                </Button>
              )}
              <div className="ml-auto flex items-center gap-2">
                <DataTableViewOptions table={table} disabled={toolbarDisabled} />
              </div>
            </>
          )}
        </div>
      )}

      <div className="relative overflow-auto overscroll-contain" style={{ maxHeight }}>
        <Table
          role="grid"
          aria-label={label}
          aria-busy={isLoading || undefined}
          aria-rowcount={isLoading ? undefined : filteredCount}
          className={cn(density === 'compact' && '[&_td]:h-(--row-height-compact)')}
        >
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id} className="hover:bg-transparent">
                {group.headers.map((header) => {
                  const meta = header.column.columnDef.meta
                  const sorted = header.column.getIsSorted()
                  return (
                    <TableHead
                      key={header.id}
                      aria-sort={
                        sorted === 'asc'
                          ? 'ascending'
                          : sorted === 'desc'
                            ? 'descending'
                            : undefined
                      }
                      className={cn(
                        meta?.align === 'right' && 'text-right',
                        meta?.align === 'center' && 'text-center',
                        header.column.id === '__select' && 'w-10 pr-0',
                      )}
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>{renderBody()}</TableBody>
        </Table>
      </div>

      {!isLoading && !isError && hasData && <DataTablePagination table={table} noun={noun} />}
    </div>
  )
}
