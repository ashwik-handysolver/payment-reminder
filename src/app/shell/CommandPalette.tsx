import { useQuery } from '@tanstack/react-query'
import { Command } from 'cmdk'
import { FileText, Search, User } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/cn'
import { formatINR } from '@/lib/format'

import { useOrg } from '../org/context'
import { NAV } from './nav'

interface PaletteData {
  customers: { id: string; name: string; open: number; outstanding: number }[]
  bills: { id: string; billNo: string; party: string; outstanding: number }[]
}

function usePaletteData(enabled: boolean) {
  const { client, orgId } = useOrg()
  return useQuery({
    queryKey: ['palette', orgId],
    enabled,
    staleTime: 30_000,
    queryFn: (): PaletteData => {
      const open = client.select('bills', (b) => b.outstanding_amount > 0)
      const customers = client.select('customers')
      const name = new Map(customers.map((c) => [c.id, c.display_name]))
      return {
        customers: customers
          .map((c) => {
            const mine = open.filter((b) => b.customer_id === c.id)
            return {
              id: c.id,
              name: c.display_name,
              open: mine.length,
              outstanding: mine.reduce((s, b) => s + b.outstanding_amount, 0),
            }
          })
          .sort((a, b) => a.name.localeCompare(b.name)),
        bills: open
          .map((b) => ({
            id: b.id,
            billNo: b.bill_no,
            party: name.get(b.customer_id) ?? '',
            outstanding: b.outstanding_amount,
          }))
          .sort((a, b) => a.billNo.localeCompare(b.billNo)),
      }
    },
  })
}

const ITEM = cn(
  'flex h-9 cursor-default items-center gap-3 rounded-xs px-2 text-sm text-ink select-none',
  'data-[selected=true]:bg-sunken [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-ink-muted',
)
const GROUP = cn(
  '[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-micro [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-label [&_[cmdk-group-heading]]:text-ink-muted [&_[cmdk-group-heading]]:uppercase',
)

/** Opens the palette on ⌘K / Ctrl+K from anywhere, including inside inputs. */
export function useCommandPaletteShortcut(setOpen: (fn: (open: boolean) => boolean) => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey) && !e.altKey) {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [setOpen])
}

/**
 * ⌘K: jump to a page, a customer or a bill. Customers open the ledger filtered to them
 * (the Customers screen arrives in Stage 4); bills open their detail sheet.
 */
export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const data = usePaletteData(open)
  // Bills are many: list them only once the user is searching.
  const searching = search.trim().length > 0

  const go = (to: string) => {
    onOpenChange(false)
    setSearch('')
    void navigate(to)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o)
        if (!o) setSearch('')
      }}
    >
      <DialogContent hideClose className="mt-[12dvh] max-w-xl self-start overflow-hidden p-0">
        <DialogTitle className="sr-only">Go to</DialogTitle>
        <DialogDescription className="sr-only">
          Search pages, customers and bills. Use the arrow keys to move and Enter to open.
        </DialogDescription>
        <Command label="Go to" loop className="flex min-h-0 flex-col">
          <div className="flex items-center gap-3 border-b border-border px-4">
            <Search aria-hidden className="size-4 shrink-0 text-ink-muted" />
            <Command.Input
              value={search}
              onValueChange={setSearch}
              placeholder="Search pages, customers, bill no."
              className="h-12 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-faint"
            />
            <Kbd aria-hidden>Esc</Kbd>
          </div>
          <Command.List className="max-h-[min(60dvh,420px)] overflow-y-auto p-1.5">
            <Command.Empty className="px-2 py-8 text-center text-sm text-ink-muted">
              Nothing matches “{search}”.
            </Command.Empty>
            {data.isPending && open && (
              <Command.Loading>
                <p className="px-2 py-3 text-sm text-ink-muted">Loading customers and bills…</p>
              </Command.Loading>
            )}
            <Command.Group heading="Pages" className={GROUP}>
              {NAV.flatMap((g) => g.items).map((item) => (
                <Command.Item
                  key={item.to}
                  value={`page ${item.label}`}
                  keywords={[item.to.slice(1)]}
                  onSelect={() => {
                    go(item.to)
                  }}
                  className={ITEM}
                >
                  <item.icon aria-hidden strokeWidth={1.75} />
                  {item.label}
                </Command.Item>
              ))}
            </Command.Group>
            {data.data && (
              <Command.Group heading="Customers" className={GROUP}>
                {(searching ? data.data.customers : data.data.customers.slice(0, 5)).map((c) => (
                  <Command.Item
                    key={c.id}
                    value={`customer ${c.name} ${c.id}`}
                    keywords={[c.name]}
                    onSelect={() => {
                      go(`/bills?q=${encodeURIComponent(c.name)}`)
                    }}
                    className={ITEM}
                  >
                    <User aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{c.name}</span>
                    <span className="figures shrink-0 text-xs text-ink-muted">
                      {c.open === 0
                        ? 'Nothing open'
                        : `${String(c.open)} open · ${formatINR(c.outstanding, { whole: true })}`}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
            {data.data && searching && (
              <Command.Group heading="Bills" className={GROUP}>
                {data.data.bills.map((b) => (
                  <Command.Item
                    key={b.id}
                    value={`bill ${b.billNo} ${b.party} ${b.id}`}
                    keywords={[b.billNo, b.party]}
                    onSelect={() => {
                      go(`/bills?bill=${encodeURIComponent(b.id)}`)
                    }}
                    className={ITEM}
                  >
                    <FileText aria-hidden />
                    <span className="mono shrink-0">{b.billNo}</span>
                    <span className="min-w-0 flex-1 truncate text-ink-muted">{b.party}</span>
                    <span className="figures shrink-0 text-xs text-ink-muted">
                      {formatINR(b.outstanding, { whole: true })}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
          <div className="flex items-center gap-4 border-t border-border px-4 py-2 text-xs text-ink-muted">
            <span className="flex items-center gap-1.5">
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd> to move
            </span>
            <span className="flex items-center gap-1.5">
              <Kbd>↵</Kbd> to open
            </span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
