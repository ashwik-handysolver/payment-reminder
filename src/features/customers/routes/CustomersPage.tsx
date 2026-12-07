import type { ColumnDef } from '@tanstack/react-table'
import { motion } from 'framer-motion'
import { Check, PauseCircle, Play } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'

import {
  DataTable,
  DataTableColumnHeader,
  PageHeader,
  selectColumn,
  Status,
} from '@/components/shared'
import { Button } from '@/components/ui/button'
import { usePauseActions, useLedger } from '@/features/bills'
import { formatINR, formatPhone, todayInOrg } from '@/lib/format'
import { pageVariants } from '@/lib/motion'

import { CustomerSheet } from '../components/CustomerSheet'
import { Avatar } from '@/components/shared'

import { PauseState } from '../components/PauseState'
import { buildCustomers, type CustomerView } from '../model/customers'

const SEVERITY_TEXT = {
  none: 'text-ink',
  due: 'text-due',
  overdue: 'text-overdue',
  late: 'text-late',
  critical: 'text-critical',
} as const

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`

function oldestText(days: number | null): string {
  if (days === null) return '—'
  if (days > 0) return `${String(days)}d overdue`
  if (days === 0) return 'Due today'
  return `Due in ${String(-days)}d`
}

const columns: ColumnDef<CustomerView>[] = [
  selectColumn<CustomerView>(),
  {
    id: 'name',
    accessorFn: (c) => c.party.name,
    header: ({ column }) => <DataTableColumnHeader column={column} title="Customer" />,
    meta: { label: 'Customer', skeletonWidth: 'w-40' },
    cell: ({ row }) => (
      <span className="flex items-center gap-2.5 font-medium text-ink">
        <Avatar name={row.original.party.name} />
        {row.original.party.name}
      </span>
    ),
  },
  {
    id: 'phone',
    accessorFn: (c) => c.party.phone ?? '',
    header: 'Phone',
    enableSorting: false,
    meta: { label: 'Phone', skeletonWidth: 'w-28' },
    cell: ({ row }) =>
      row.original.party.phone ? (
        <span className="figures whitespace-nowrap">{formatPhone(row.original.party.phone)}</span>
      ) : (
        <span className="text-ink-faint">—</span>
      ),
  },
  {
    id: 'email',
    accessorFn: (c) => c.party.email ?? '',
    header: 'Email',
    enableSorting: false,
    meta: { label: 'Email', skeletonWidth: 'w-36', cellClassName: 'max-w-56' },
    cell: ({ row }) =>
      row.original.party.email ? (
        <span className="block truncate">{row.original.party.email}</span>
      ) : (
        <span className="text-ink-faint">—</span>
      ),
  },
  {
    id: 'optIn',
    accessorFn: (c) => (c.party.whatsappOptIn ? 1 : 0),
    header: ({ column }) => <DataTableColumnHeader column={column} title="WhatsApp" />,
    meta: { label: 'WhatsApp opt-in', align: 'center', skeletonWidth: 'w-6' },
    cell: ({ row }) =>
      row.original.party.whatsappOptIn ? (
        <Check aria-label="Opted in" className="mx-auto size-4 text-success" />
      ) : (
        <span className="sr-only">Not opted in</span>
      ),
  },
  {
    id: 'open',
    accessorFn: (c) => c.openCount,
    header: ({ column }) => <DataTableColumnHeader column={column} title="Open bills" />,
    meta: { label: 'Open bills', align: 'right', skeletonWidth: 'w-8' },
    cell: ({ row }) => <span className="figures">{row.original.openCount || '—'}</span>,
  },
  {
    id: 'total',
    accessorFn: (c) => c.total,
    header: ({ column }) => <DataTableColumnHeader column={column} title="Outstanding" />,
    meta: { label: 'Outstanding', align: 'right', skeletonWidth: 'w-20' },
    cell: ({ row }) => (
      <span className="figures font-medium text-ink">
        {row.original.total ? formatINR(row.original.total, { whole: true }) : '—'}
      </span>
    ),
  },
  {
    id: 'oldest',
    accessorFn: (c) => c.oldestDays ?? Number.NEGATIVE_INFINITY,
    header: ({ column }) => <DataTableColumnHeader column={column} title="Oldest" />,
    meta: { label: 'Oldest overdue', skeletonWidth: 'w-20' },
    cell: ({ row }) => {
      const c = row.original
      return (
        <span
          className={
            c.oldestDays !== null && c.oldestDays > 0 && c.pauseState === 'none'
              ? `figures font-medium ${SEVERITY_TEXT[c.severity]}`
              : 'figures text-ink-muted'
          }
        >
          {oldestText(c.oldestDays)}
        </span>
      )
    },
  },
  {
    id: 'status',
    accessorFn: (c) => (c.pauseState === 'customer' ? 2 : c.missingContact ? 1 : 0),
    header: ({ column }) => <DataTableColumnHeader column={column} title="Reminders" />,
    meta: { label: 'Reminders', skeletonWidth: 'w-24' },
    cell: ({ row }) => {
      const c = row.original
      return c.missingContact && c.pauseState !== 'customer' ? (
        <Status tone="missing">Missing contact</Status>
      ) : (
        <PauseState customer={c} />
      )
    },
  },
]

/** Customers: every party from Tally, its contacts and its pause state. */
export function Component() {
  const ledger = useLedger()
  const pauses = usePauseActions()
  const [params, setParams] = useSearchParams()
  const today = todayInOrg()
  const customers = useMemo(
    () => (ledger.data ? buildCustomers(ledger.data, today) : undefined),
    [ledger.data, today],
  )
  const openId = params.get('customer')
  const open = customers?.find((c) => c.party.id === openId) ?? null
  // Keep the last customer on screen while the sheet animates closed.
  const [last, setLast] = useState(open)
  if (open && open !== last) setLast(open)

  useEffect(() => {
    document.title = 'Customers · Payment Reminders'
  }, [])

  const setCustomer = (id: string | null) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (id) next.set('customer', id)
        else next.delete('customer')
        return next
      },
      { replace: id === null, preventScrollReset: true },
    )
  }

  const pausedCount = customers?.filter((c) => c.pauseState === 'customer').length ?? 0

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate">
      <PageHeader
        title="Customers"
        meta={
          customers && (
            <span className="figures">
              {plural(customers.length, 'customer')} · {plural(pausedCount, 'paused', 'paused')}
            </span>
          )
        }
      />
      <DataTable
        label="Customers"
        noun="customers"
        columns={columns}
        data={customers}
        getRowId={(c) => c.party.id}
        isLoading={ledger.isPending}
        isError={ledger.isError}
        isRetrying={ledger.isRefetching}
        onRetry={() => {
          void ledger.refetch()
        }}
        onRowClick={(c) => {
          setCustomer(c.party.id)
        }}
        activeRowId={openId}
        enableRowSelection
        searchPlaceholder="Search customers"
        initialSorting={[{ id: 'total', desc: true }]}
        pageSize={25}
        maxHeight="none"
        bulkActions={(rows, clear) => {
          const resumable = rows.filter((c) => c.pauseState === 'customer')
          const subject = (n: number) => plural(n, 'customer')
          return (
            <>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  pauses.requestPause({
                    target: rows.map((c) => ({ kind: 'party', id: c.party.id }) as const),
                    subject: subject(rows.length),
                    onDone: clear,
                  })
                }}
              >
                <PauseCircle aria-hidden />
                Pause
              </Button>
              {resumable.length > 0 && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    pauses.resume({
                      target: resumable.map((c) => ({ kind: 'party', id: c.party.id }) as const),
                      subject: subject(resumable.length),
                      onDone: clear,
                    })
                  }}
                >
                  <Play aria-hidden />
                  Resume {resumable.length < rows.length ? resumable.length : ''}
                </Button>
              )}
            </>
          )
        }}
      />
      <CustomerSheet
        open={openId !== null}
        onOpenChange={(o) => {
          if (!o) setCustomer(null)
        }}
        customer={openId ? open : last}
        loading={ledger.isPending}
        notFound={!ledger.isPending && openId !== null && !open}
        onPause={pauses.requestPause}
        onResume={pauses.resume}
      />
      {pauses.dialog}
    </motion.div>
  )
}
