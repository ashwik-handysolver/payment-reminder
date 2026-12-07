import type { Column } from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'

import { cn } from '@/lib/cn'

interface Props<TData, TValue> {
  column: Column<TData, TValue>
  title: string
  className?: string
}

/** Sortable header. The <th> carries aria-sort (set in DataTable); this is the toggle. */
export function DataTableColumnHeader<TData, TValue>({
  column,
  title,
  className,
}: Props<TData, TValue>) {
  const align = column.columnDef.meta?.align
  if (!column.getCanSort()) {
    return <span className={cn(align === 'right' && 'block text-right', className)}>{title}</span>
  }
  const sorted = column.getIsSorted()
  const Icon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ChevronsUpDown
  return (
    <button
      type="button"
      onClick={column.getToggleSortingHandler()}
      className={cn(
        '-mx-1.5 inline-flex h-7 items-center gap-1 rounded-xs px-1.5 font-medium',
        'transition-fast transition-colors hover:bg-border/60 hover:text-ink',
        'focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-focus',
        sorted && 'text-ink',
        align === 'right' && 'float-right flex-row-reverse',
        className,
      )}
    >
      {title}
      <Icon
        aria-hidden
        className={cn('size-3.5 shrink-0', sorted ? 'text-ink' : 'text-ink-faint')}
      />
    </button>
  )
}
