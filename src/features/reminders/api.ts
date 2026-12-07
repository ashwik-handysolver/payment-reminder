import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { getClient } from '@/lib/db'
import type {
  ChannelKind,
  ReminderStage,
  ReminderStatus,
  SkipReason,
  Timestamp,
} from '@/types/database'

/** One row of the reminder log, joined with its customer and bill. */
export interface LogEntry {
  id: string
  /** When it went out, failed, or was decided (skips). */
  at: Timestamp
  party: string
  customerId: string
  billId: string
  billNo: string
  stage: ReminderStage
  channel: ChannelKind | null
  recipient: string | null
  status: ReminderStatus
  failureReason: string | null
  skipReason: SkipReason | null
  body: string | null
  subject: string | null
}

const LATENCY_MS = 300
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
export const reminderLogKey = ['reminders', 'log'] as const

function readLog(): LogEntry[] {
  const client = getClient()
  const customers = new Map(client.select('customers').map((c) => [c.id, c.display_name]))
  const bills = new Map(client.select('bills').map((b) => [b.id, b.bill_no]))
  const templates = new Map(client.select('message_templates').map((t) => [t.id, t]))
  return client
    .select('reminders')
    .map((r) => ({
      id: r.id,
      at: r.failed_at ?? r.delivered_at ?? r.sent_at ?? r.created_at,
      party: customers.get(r.customer_id) ?? '',
      customerId: r.customer_id,
      billId: r.bill_id,
      billNo: bills.get(r.bill_id) ?? '',
      stage: r.stage,
      channel: r.channel,
      recipient: r.recipient,
      status: r.status,
      failureReason: r.failure_reason,
      skipReason: r.skip_reason,
      body: r.rendered_body,
      subject: r.template_id ? (templates.get(r.template_id)?.subject ?? null) : null,
    }))
    .sort((a, b) => b.at.localeCompare(a.at))
}

export function useReminderLog() {
  return useQuery({
    queryKey: reminderLogKey,
    queryFn: async () => {
      await wait(LATENCY_MS)
      return readLog()
    },
  })
}

/**
 * Retry a failed reminder through the mock provider: it goes out again on the same row
 * (the unique bill/stage/channel key means a retry never becomes a second reminder).
 */
export function useRetryReminder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await wait(LATENCY_MS)
      const now = new Date().toISOString()
      getClient().update('reminders', [id], {
        status: 'sent',
        failure_reason: null,
        failed_at: null,
        sent_at: now,
      })
    },
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: reminderLogKey })
      const previous = qc.getQueryData<LogEntry[]>(reminderLogKey)
      if (previous) {
        qc.setQueryData<LogEntry[]>(
          reminderLogKey,
          previous.map((e) =>
            e.id === id
              ? { ...e, status: 'sent', failureReason: null, at: new Date().toISOString() }
              : e,
          ),
        )
      }
      return { previous }
    },
    onError: (_e, _id, ctx) => {
      if (ctx?.previous) qc.setQueryData(reminderLogKey, ctx.previous)
    },
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: reminderLogKey }),
        qc.invalidateQueries({ queryKey: ['bills'] }),
      ]),
  })
}
