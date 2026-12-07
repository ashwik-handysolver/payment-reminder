import { Search, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useRef } from 'react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/cn'

import type { GroupBy } from '../model/ledger'
import { LedgerFilters, type LedgerFilterValue } from './LedgerFilters'
import { DEFAULT_COLUMNS } from '../model/view'
import { type Density, type LedgerColumns } from './LedgerTable'

/**
 * Party or bill number search. `shortcut` makes "/" focus it from anywhere on the page;
 * give it to exactly one search at a time (the condensed header takes it while shown).
 */
export function LedgerSearch({
  query,
  onQueryChange,
  shortcut = true,
  size = 'default',
  className,
}: {
  query: string
  onQueryChange: (q: string) => void
  shortcut?: boolean
  size?: 'default' | 'sm'
  className?: string
}) {
  const ref = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!shortcut) return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target
      const typing =
        t instanceof HTMLElement &&
        (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
      if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey) {
        e.preventDefault()
        ref.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [shortcut])

  return (
    <Input
      ref={ref}
      type="search"
      value={query}
      onChange={(e) => {
        onQueryChange(e.target.value)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && query) {
          e.preventDefault()
          onQueryChange('')
        }
      }}
      placeholder="Search party or bill no."
      aria-label="Search bills"
      className={cn(
        '[&::-webkit-search-cancel-button]:hidden',
        size === 'sm' && 'h-(--control-height-sm)',
        className,
      )}
      leading={<Search aria-hidden />}
      trailing={
        query ? (
          <Button
            variant="ghost"
            size="icon-sm"
            className="size-6"
            aria-label="Clear search"
            onClick={() => {
              onQueryChange('')
              ref.current?.focus()
            }}
          >
            <X aria-hidden />
          </Button>
        ) : shortcut ? (
          <Kbd aria-hidden className="mr-1">
            /
          </Kbd>
        ) : null
      }
    />
  )
}

interface LedgerToolbarProps {
  query: string
  onQueryChange: (q: string) => void
  /** False while the condensed header owns the "/" shortcut. */
  searchShortcut?: boolean
  group: GroupBy
  onGroupChange: (g: GroupBy) => void
  columns: LedgerColumns
  onColumnsChange: (c: LedgerColumns) => void
  /** Customer, status and amount filters; omit to hide the Filters button. */
  filters?: LedgerFilterValue
  onFiltersChange?: (f: LedgerFilterValue) => void
  parties?: { id: string; name: string }[]
  className?: string
}

const stay = (e: Event) => {
  e.preventDefault()
}

/** Sits on the canvas: no box. Search left; one View menu right (grouping, columns, density). */
export function LedgerToolbar({
  query,
  onQueryChange,
  searchShortcut = true,
  group,
  onGroupChange,
  columns,
  onColumnsChange,
  filters,
  onFiltersChange,
  parties,
  className,
}: LedgerToolbarProps) {
  const isDefault =
    columns.billNo === DEFAULT_COLUMNS.billNo &&
    columns.channels === DEFAULT_COLUMNS.channels &&
    columns.density === DEFAULT_COLUMNS.density
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3', className)}>
      <div className="w-full sm:max-w-xs">
        <LedgerSearch query={query} onQueryChange={onQueryChange} shortcut={searchShortcut} />
      </div>
      <div className="flex items-center gap-1">
        {filters && onFiltersChange && (
          <LedgerFilters value={filters} onChange={onFiltersChange} parties={parties ?? []} />
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm">
              <SlidersHorizontal aria-hidden />
              View
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            <DropdownMenuLabel>Group by</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={group}
              onValueChange={(v) => {
                onGroupChange(v === 'bill' ? 'bill' : 'party')
              }}
            >
              <DropdownMenuRadioItem value="party" onSelect={stay}>
                Party
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="bill" onSelect={stay}>
                Bill
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Show</DropdownMenuLabel>
            <DropdownMenuCheckboxItem
              checked={columns.billNo}
              onCheckedChange={(v) => {
                onColumnsChange({ ...columns, billNo: v })
              }}
              onSelect={stay}
            >
              {group === 'party' ? 'Bill count / bill no.' : 'Bill no.'}
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              checked={columns.channels}
              onCheckedChange={(v) => {
                onColumnsChange({ ...columns, channels: v })
              }}
              onSelect={stay}
            >
              Channel problems
            </DropdownMenuCheckboxItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Density</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={columns.density}
              onValueChange={(v) => {
                onColumnsChange({ ...columns, density: v as Density })
              }}
            >
              <DropdownMenuRadioItem value="comfortable" onSelect={stay}>
                Comfortable
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="compact" onSelect={stay}>
                Compact
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            {!isDefault && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => {
                    onColumnsChange(DEFAULT_COLUMNS)
                  }}
                >
                  Reset view
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}
