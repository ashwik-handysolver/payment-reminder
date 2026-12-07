import { isPauseActive, type OrgClient } from '@/lib/db'
import type { CustomerRow, DateOnly, OutstandingBillRow, StageStatus } from '@/types/database'

import type { ContactChange } from '../model/contact'
import type { PauseChange } from '../model/pause'
import type { Bill, Ledger, Party, Pause, StageOutcome } from '../types'

/** Database rows to the feature's view model, and pause changes back to rows. */

function toParty(c: CustomerRow, today: DateOnly): Party {
  return {
    id: c.id,
    name: c.display_name,
    phone: c.phone,
    whatsappOptIn: c.whatsapp_opt_in,
    email: c.email,
    paused: isPauseActive(c, today)
      ? { until: c.paused_until, reason: c.paused_reason, since: c.paused_at ?? '' }
      : null,
  }
}

const toStage = (s: StageStatus): StageOutcome => ({
  stage: s.stage,
  date: s.scheduled_for,
  state: s.state,
  skipReason: s.skip_reason,
  sentAt: s.sent_at,
  deliveries: s.channels.map((c) => ({
    channel: c.channel,
    status: c.status,
    at: c.at,
    ...(c.failure_reason ? { error: c.failure_reason } : {}),
  })),
})

function toBill(row: OutstandingBillRow): Bill {
  return {
    id: row.id,
    billNo: row.bill_no,
    partyId: row.customer_id,
    billDate: row.bill_date,
    dueDate: row.due_date,
    amount: row.outstanding_amount,
    paused:
      row.paused_scope === 'bill'
        ? { until: row.paused_until, reason: row.paused_reason, since: row.paused_at ?? '' }
        : null,
    reminders: row.reminder_stages.map(toStage),
  }
}

export function ledgerFromClient(client: OrgClient, today: DateOnly): Ledger {
  const syncedAt =
    client
      .select('sync_runs', (r) => r.status !== 'failed')
      .map((r) => r.finished_at ?? r.started_at)
      .sort()
      .at(-1) ?? ''
  return {
    parties: client.select('customers').map((c) => toParty(c, today)),
    bills: client.view('v_outstanding_bills').map(toBill),
    syncedAt,
  }
}

const pauseColumns = (pause: Pause | null) => ({
  is_paused: pause !== null,
  paused_reason: pause?.reason ?? null,
  paused_until: pause?.until ?? null,
  paused_at: pause?.since ?? null,
})

/** Applies pause changes in order. Resuming a customer also clears its bills' own pauses. */
export function writeContact(client: OrgClient, c: ContactChange, now = new Date()): void {
  client.update('customers', [c.partyId], {
    phone: c.phone,
    email: c.email,
    whatsapp_opt_in: c.whatsappOptIn,
    updated_at: now.toISOString(),
  })
}

export function writePauses(client: OrgClient, changes: PauseChange[], now = new Date()): void {
  for (const { target, pause } of changes) {
    if (target.kind === 'bills') {
      client.update('bills', target.ids, pauseColumns(pause))
      continue
    }
    client.update('customers', [target.id], {
      ...pauseColumns(pause),
      updated_at: now.toISOString(),
    })
    if (!pause) {
      const paused = client.select('bills', (b) => b.customer_id === target.id && b.is_paused)
      client.update(
        'bills',
        paused.map((b) => b.id),
        pauseColumns(null),
      )
    }
  }
}
