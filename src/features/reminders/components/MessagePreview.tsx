import { Mail } from 'lucide-react'

import { formatDateTime } from '@/lib/format'

import { type LogEntry, useReminderLog } from '../api'

/** The rendered message as the customer saw it: a WhatsApp bubble or an email. */
export function MessagePreview({ entry }: { entry: LogEntry }) {
  if (!entry.body) {
    return <p className="text-sm text-ink-muted">Nothing was sent for a skipped stage.</p>
  }
  if (entry.channel === 'email') {
    return (
      <div className="overflow-hidden rounded-md border border-border bg-canvas">
        <div className="flex flex-col gap-0.5 border-b border-border px-4 py-3 text-xs text-ink-muted">
          <span>
            To <span className="text-ink">{entry.recipient}</span>
          </span>
          <span className="flex items-center gap-1.5 text-sm font-medium text-ink">
            <Mail aria-hidden className="size-3.5 text-ink-muted" />
            {entry.subject ?? 'Payment reminder'}
          </span>
        </div>
        <p className="px-4 py-3 text-sm whitespace-pre-line text-ink">{entry.body}</p>
      </div>
    )
  }
  return (
    <div className="rounded-md bg-sunken p-4">
      <div className="ml-auto max-w-[85%] rounded-lg rounded-tr-xs bg-surface px-3 py-2 text-sm whitespace-pre-line text-ink shadow-xs">
        {entry.body}
        <span className="figures mt-1 block text-right text-micro text-ink-faint">
          {formatDateTime(entry.at)}
        </span>
      </div>
    </div>
  )
}

/** Every message that went out for one stage of one bill. */
export function SentMessages({ billId, stage }: { billId: string; stage: number }) {
  const log = useReminderLog()
  if (log.isPending) return <div className="h-24 animate-pulse rounded-md bg-sunken" />
  const entries = (log.data ?? []).filter((e) => e.billId === billId && e.stage === stage && e.body)
  if (entries.length === 0)
    return <p className="text-xs text-ink-muted">No message text was recorded.</p>
  return (
    <div className="flex flex-col gap-2">
      {entries.map((e) => (
        <MessagePreview key={e.id} entry={e} />
      ))}
    </div>
  )
}
