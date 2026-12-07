import { ListFilter } from 'lucide-react'
import { useId, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/cn'

import { BILL_STATUS_LABEL, BILL_STATUSES, type BillStatus } from '../model/ledger'

export interface LedgerFilterValue {
  partyId: string | null
  statuses: ReadonlySet<BillStatus>
  amountMin: number | null
  amountMax: number | null
}

const ALL = '__all'

/** Counts the filters this popover owns, for the trigger's badge. */
function countFilters(f: LedgerFilterValue): number {
  return (
    (f.partyId ? 1 : 0) +
    (f.statuses.size > 0 ? 1 : 0) +
    (f.amountMin !== null || f.amountMax !== null ? 1 : 0)
  )
}

function AmountInput({
  label,
  value,
  onCommit,
}: {
  label: string
  value: number | null
  onCommit: (v: number | null) => void
}) {
  // Local text so typing doesn't refilter on every keystroke; commits on blur or Enter.
  const [text, setText] = useState(value === null ? '' : String(value))
  const [last, setLast] = useState(value)
  if (value !== last) {
    setLast(value)
    setText(value === null ? '' : String(value))
  }
  const commit = () => {
    const n = text.trim() === '' ? null : Number(text.replace(/[,₹\s]/g, ''))
    onCommit(n !== null && Number.isFinite(n) && n >= 0 ? n : null)
  }
  return (
    <Input
      inputMode="numeric"
      aria-label={label}
      placeholder={label}
      value={text}
      onChange={(e) => {
        setText(e.target.value)
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit()
      }}
      leading={<span className="text-sm text-ink-muted">₹</span>}
      className="figures h-(--control-height-sm)"
    />
  )
}

/** Customer, status and amount range: the filters that don't earn a place on the page. */
export function LedgerFilters({
  value,
  onChange,
  parties,
}: {
  value: LedgerFilterValue
  onChange: (v: LedgerFilterValue) => void
  parties: { id: string; name: string }[]
}) {
  const id = useId()
  const count = countFilters(value)
  const toggleStatus = (s: BillStatus) => {
    const next = new Set(value.statuses)
    if (next.has(s)) next.delete(s)
    else next.add(s)
    onChange({ ...value, statuses: next })
  }
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={count ? `Filters, ${String(count)} on` : 'Filters'}
        >
          <ListFilter aria-hidden />
          Filters
          {count > 0 && (
            <span
              aria-hidden
              className="figures grid size-4 place-items-center rounded-full bg-accent text-micro text-primary-fg"
            >
              {count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-80 flex-col gap-5">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-party`} className="micro-label">
            Customer
          </label>
          <Select
            value={value.partyId ?? ALL}
            onValueChange={(v) => {
              onChange({ ...value, partyId: v === ALL ? null : v })
            }}
          >
            <SelectTrigger id={`${id}-party`} className="h-(--control-height-sm)">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value={ALL}>All customers</SelectItem>
              {parties.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="micro-label mb-2">Status</legend>
          {BILL_STATUSES.map((s) => (
            <label key={s} className="flex items-center gap-2 text-sm text-ink">
              <Checkbox
                checked={value.statuses.has(s)}
                onCheckedChange={() => {
                  toggleStatus(s)
                }}
              />
              {BILL_STATUS_LABEL[s]}
            </label>
          ))}
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="micro-label mb-2">Outstanding amount</legend>
          <div className="flex items-center gap-2">
            <AmountInput
              label="Min"
              value={value.amountMin}
              onCommit={(v) => {
                onChange({ ...value, amountMin: v })
              }}
            />
            <span aria-hidden className="text-ink-muted">
              –
            </span>
            <AmountInput
              label="Max"
              value={value.amountMax}
              onCommit={(v) => {
                onChange({ ...value, amountMax: v })
              }}
            />
          </div>
        </fieldset>

        <div className={cn('flex justify-end', count === 0 && 'invisible')}>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              onChange({ partyId: null, statuses: new Set(), amountMin: null, amountMax: null })
            }}
          >
            Clear filters
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
