import { addDays, todayInOrg } from '@/lib/format'
import type { ColumnDef } from '@tanstack/react-table'
import { motion } from 'framer-motion'
import { RotateCcw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'

import {
  Avatar,
  DataTable,
  DataTableColumnHeader,
  DetailRow,
  DetailSection,
  DetailSheet,
  PageHeader,
  Status,
} from '@/components/shared'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { formatDateTime, formatPhone } from '@/lib/format'
import { pageVariants } from '@/lib/motion'
import type { ReminderStatus } from '@/types/database'

import { type LogEntry, useReminderLog, useRetryReminder } from '../api'
import { MessagePreview } from '../components/MessagePreview'

const STATUS_TEXT: Record<ReminderStatus, string> = {
  queued: 'Queued',
  sent: 'Sent',
  delivered: 'Delivered',
  failed: 'Failed',
  skipped: 'Skipped',
}
const STATUS_TONE = {
  queued: 'neutral',
  sent: 'info',
  delivered: 'success',
  failed: 'failed',
  skipped: 'neutral',
} as const
const SKIP_TEXT = {
  superseded: 'A later reminder was already due',
  missing_contact: 'No contact on file',
} as const
const CHANNEL = { whatsapp: 'WhatsApp', email: 'Email' } as const
const RANGES = {
  '7': 'Last 7 days',
  '30': 'Last 30 days',
  '90': 'Last 90 days',
  all: 'All time',
} as const
type Range = keyof typeof RANGES

const recipientText = (e: LogEntry) =>
  e.recipient ? (e.channel === 'whatsapp' ? formatPhone(e.recipient) : e.recipient) : '—'

const columns: ColumnDef<LogEntry>[] = [
  {
    id: 'at',
    accessorKey: 'at',
    header: ({ column }) => <DataTableColumnHeader column={column} title="When" />,
    meta: { label: 'When', skeletonWidth: 'w-28' },
    cell: ({ row }) => (
      <span className="figures whitespace-nowrap text-ink-muted">
        {formatDateTime(row.original.at)}
      </span>
    ),
  },
  {
    id: 'party',
    accessorKey: 'party',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Party" />,
    meta: { label: 'Party', skeletonWidth: 'w-36' },
    cell: ({ row }) => (
      <span className="flex items-center gap-2 font-medium text-ink">
        <Avatar name={row.original.party} className="size-6" />
        {row.original.party}
      </span>
    ),
  },
  {
    id: 'billNo',
    accessorKey: 'billNo',
    header: 'Bill no.',
    enableSorting: false,
    meta: { label: 'Bill no.', skeletonWidth: 'w-24' },
    cell: ({ row }) => <span className="mono text-xs">{row.original.billNo}</span>,
  },
  {
    id: 'stage',
    accessorFn: (e) => `R${String(e.stage)}`,
    header: 'Stage',
    filterFn: 'equalsString',
    meta: { label: 'Stage', skeletonWidth: 'w-6' },
  },
  {
    id: 'channel',
    accessorFn: (e) => e.channel ?? 'none',
    header: 'Channel',
    filterFn: 'equalsString',
    meta: { label: 'Channel', skeletonWidth: 'w-16' },
    cell: ({ row }) => (row.original.channel ? CHANNEL[row.original.channel] : '—'),
  },
  {
    id: 'recipient',
    accessorFn: recipientText,
    header: 'Recipient',
    enableSorting: false,
    meta: { label: 'Recipient', skeletonWidth: 'w-32', cellClassName: 'max-w-52' },
    cell: ({ row }) => (
      <span className="figures block truncate text-ink-muted">{recipientText(row.original)}</span>
    ),
  },
  {
    id: 'status',
    accessorKey: 'status',
    header: 'Status',
    filterFn: 'equalsString',
    meta: { label: 'Status', skeletonWidth: 'w-20' },
    cell: ({ row }) => (
      <Status tone={STATUS_TONE[row.original.status]}>{STATUS_TEXT[row.original.status]}</Status>
    ),
  },
  {
    id: 'reason',
    accessorFn: (e) => e.failureReason ?? (e.skipReason ? SKIP_TEXT[e.skipReason] : ''),
    header: 'Reason',
    enableSorting: false,
    meta: { label: 'Reason', skeletonWidth: 'w-32', cellClassName: 'max-w-64' },
    cell: ({ getValue }) => (
      <span className="block truncate text-xs text-ink-muted">{String(getValue())}</span>
    ),
  },
]

function FilterSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T | 'all'
  options: Record<T, string>
  onChange: (v: T | 'all') => void
}) {
  return (
    <Select
      value={value}
      onValueChange={(v) => {
        onChange(v as T | 'all')
      }}
    >
      <SelectTrigger aria-label={label} className="h-(--control-height-sm) w-auto min-w-32 gap-2">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{label}: all</SelectItem>
        {(Object.entries(options) as [T, string][]).map(([k, v]) => (
          <SelectItem key={k} value={k}>
            {v}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Reminder log: every message the engine sent, failed or skipped. */
export function Component() {
  const log = useReminderLog()
  const retry = useRetryReminder()
  const [params, setParams] = useSearchParams()
  const [range, setRange] = useState<Range>('30')
  const [stage, setStage] = useState<'R1' | 'R2' | 'R3' | 'all'>('all')
  const [channel, setChannel] = useState<'whatsapp' | 'email' | 'all'>('all')
  const [status, setStatus] = useState<ReminderStatus | 'all'>('all')

  useEffect(() => {
    document.title = 'Reminders · Payment Reminders'
  }, [])

  const data = useMemo(() => {
    if (!log.data) return undefined
    const since = range === 'all' ? '' : addDays(todayInOrg(), -Number(range))
    return log.data.filter(
      (e) =>
        e.at >= since &&
        (stage === 'all' || `R${String(e.stage)}` === stage) &&
        (channel === 'all' || e.channel === channel) &&
        (status === 'all' || e.status === status),
    )
  }, [log.data, range, stage, channel, status])

  const counts = useMemo(() => {
    const c = { sent: 0, failed: 0 }
    for (const e of data ?? []) {
      if (e.status === 'sent' || e.status === 'delivered') c.sent += 1
      if (e.status === 'failed') c.failed += 1
    }
    return c
  }, [data])

  const openId = params.get('reminder')
  const open = log.data?.find((e) => e.id === openId) ?? null
  const setOpen = (id: string | null) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (id) next.set('reminder', id)
        else next.delete('reminder')
        return next
      },
      { preventScrollReset: true },
    )
  }
  const filtered = range !== '30' || stage !== 'all' || channel !== 'all' || status !== 'all'

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate">
      <PageHeader
        title="Reminders"
        meta={
          data && (
            <span className="figures">
              {counts.sent.toLocaleString('en-IN')} sent · {counts.failed.toLocaleString('en-IN')}{' '}
              failed · {RANGES[range].toLowerCase()}
            </span>
          )
        }
      />
      <DataTable
        label="Reminder log"
        noun="reminders"
        columns={columns}
        data={data}
        getRowId={(e) => e.id}
        isLoading={log.isPending}
        isError={log.isError}
        onRetry={() => {
          void log.refetch()
        }}
        onRowClick={(e) => {
          setOpen(e.id)
        }}
        activeRowId={openId}
        searchPlaceholder="Search party, bill no. or recipient"
        initialSorting={[{ id: 'at', desc: true }]}
        pageSize={25}
        maxHeight="none"
        isFiltered={filtered}
        onClearFilters={() => {
          setRange('30')
          setStage('all')
          setChannel('all')
          setStatus('all')
        }}
        filters={
          <>
            <FilterSelect
              label="Date"
              value={range}
              options={RANGES}
              onChange={(v) => {
                setRange(v === 'all' ? 'all' : v)
              }}
            />
            <FilterSelect
              label="Stage"
              value={stage}
              options={{ R1: 'R1', R2: 'R2', R3: 'R3' }}
              onChange={setStage}
            />
            <FilterSelect label="Channel" value={channel} options={CHANNEL} onChange={setChannel} />
            <FilterSelect
              label="Status"
              value={status}
              options={STATUS_TEXT}
              onChange={setStatus}
            />
          </>
        }
      />
      <DetailSheet
        open={openId !== null}
        onOpenChange={(o) => {
          if (!o) setOpen(null)
        }}
        loading={log.isPending}
        title={open ? `R${String(open.stage)} to ${open.party}` : 'Reminder'}
        description={open && <span className="mono text-xs">{open.billNo}</span>}
        badges={open && <Status tone={STATUS_TONE[open.status]}>{STATUS_TEXT[open.status]}</Status>}
        footer={
          open?.status === 'failed' ? (
            <Button
              variant="secondary"
              loading={retry.isPending}
              onClick={() => {
                retry.mutate(open.id, {
                  onSuccess: () => toast.success(`Reminder sent again to ${open.party}`),
                  onError: () => toast.error('Couldn’t retry. Nothing was sent.'),
                })
              }}
            >
              <RotateCcw aria-hidden />
              Retry
            </Button>
          ) : undefined
        }
      >
        {open && (
          <div className="flex flex-col">
            {open.failureReason && (
              <div className="mb-5 border-l-2 border-danger py-1 pl-3 text-sm">
                <p className="font-medium text-failed">Not delivered</p>
                <p className="text-xs text-ink-muted">{open.failureReason}</p>
              </div>
            )}
            <DetailSection title="Message">
              <MessagePreview entry={open} />
            </DetailSection>
            <DetailSection title="Details">
              <dl>
                <DetailRow label="When">
                  <span className="figures">{formatDateTime(open.at)}</span>
                </DetailRow>
                <DetailRow label="Channel">{open.channel ? CHANNEL[open.channel] : '—'}</DetailRow>
                <DetailRow label="Recipient">
                  <span className="figures break-all">{recipientText(open)}</span>
                </DetailRow>
                {open.skipReason && (
                  <DetailRow label="Skipped">{SKIP_TEXT[open.skipReason]}</DetailRow>
                )}
                <DetailRow label="Bill">
                  <Link
                    className="mono text-accent underline-offset-4 hover:underline"
                    to={`/bills?bill=${encodeURIComponent(open.billId)}`}
                  >
                    {open.billNo}
                  </Link>
                </DetailRow>
              </dl>
            </DetailSection>
          </div>
        )}
      </DetailSheet>
    </motion.div>
  )
}
