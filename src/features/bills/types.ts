import type {
  ChannelKind,
  DateOnly,
  ReminderStage,
  SkipReason,
  StageState,
  Timestamp,
} from '@/types/database'

/**
 * The bills feature's view model, mapped from `v_outstanding_bills` and `customers` in
 * `data/fromDb.ts`. Components only see these shapes, never database rows.
 */

export type Channel = ChannelKind
export type Stage = ReminderStage
export type { SkipReason, StageState }
export type DeliveryStatus = 'queued' | 'sent' | 'delivered' | 'failed'

export interface Pause {
  /** YYYY-MM-DD. Null = until resumed by hand. */
  until: DateOnly | null
  reason: string | null
  since: Timestamp
}

export interface Party {
  id: string
  name: string
  /** E.164, e.g. +919876543210. */
  phone: string | null
  whatsappOptIn: boolean
  email: string | null
  /** Customer-level pause: covers every bill of this party. Only active pauses. */
  paused: Pause | null
}

export interface Delivery {
  channel: Channel
  status: DeliveryStatus
  /** ISO timestamp of the last status change. */
  at: Timestamp
  error?: string
}

/** One stage of a bill's reminders, straight from the view's `reminder_stages`. */
export interface StageOutcome {
  stage: Stage
  /** The stage's date under the rules. */
  date: DateOnly
  state: StageState
  skipReason: SkipReason | null
  /** When it actually went out. Later than `date` after catch-up. */
  sentAt: Timestamp | null
  deliveries: Delivery[]
}

export interface Bill {
  id: string
  billNo: string
  partyId: string
  billDate: DateOnly
  dueDate: DateOnly
  /** Outstanding amount in rupees, with paise. */
  amount: number
  /** The bill's own active pause; a customer pause lives on the party. */
  paused: Pause | null
  /** R1, R2, R3 in order. */
  reminders: StageOutcome[]
}

export interface Ledger {
  parties: Party[]
  bills: Bill[]
  /** ISO timestamp of the last successful Tally sync. */
  syncedAt: Timestamp
}
