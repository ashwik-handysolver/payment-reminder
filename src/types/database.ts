/**
 * Database types: one Row type per table and view, snake_case columns, in the shape
 * `supabase gen types` produces. The prototype runs on the in-memory database in
 * `src/lib/db`; a Postgres backend can replace it later without touching callers.
 */

export type Uuid = string
/** Calendar date, YYYY-MM-DD, in the org timezone. */
export type DateOnly = string
/** ISO 8601 timestamp (UTC). */
export type Timestamp = string

export type ProfileRole = 'owner' | 'staff'
export type BillStatus = 'open' | 'paid'
export type ChannelKind = 'whatsapp' | 'email'
export type ReminderStage = 1 | 2 | 3
export type ReminderStatus = 'queued' | 'sent' | 'delivered' | 'failed' | 'skipped'
/**
 * `superseded`: a later stage was already due when the engine reached this bill (it arrived
 * late from Tally, or reminders were paused over this stage's date), so only the latest went.
 * `missing_contact`: no WhatsApp number (opted in) and no email on file.
 */
export type SkipReason = 'superseded' | 'missing_contact'
export type TemplateStatus = 'draft' | 'pending' | 'approved' | 'rejected'
export type SyncStatus = 'success' | 'failed' | 'partial'
export type AgeingBucketKind =
  'not_due' | 'due_today' | 'overdue_1_9' | 'overdue_10_24' | 'overdue_25_plus'

/* ── Tables ───────────────────────────────────────────────────────────── */

export interface OrganizationRow {
  id: Uuid
  name: string
  /** IANA zone. Reminder dates and "days overdue" are counted in it. */
  timezone: string
  sync_frequency_minutes: number
  created_at: Timestamp
}

export interface ProfileRow {
  /** Same id as the auth user. */
  id: Uuid
  organization_id: Uuid
  full_name: string
  email: string
  role: ProfileRole
}

export interface CustomerRow {
  id: Uuid
  org_id: Uuid
  /** Ledger name in Tally; the sync key. Unique per org. */
  tally_ledger_name: string
  display_name: string
  /** E.164, e.g. +919876543210. */
  phone: string | null
  email: string | null
  whatsapp_opt_in: boolean
  is_paused: boolean
  paused_reason: string | null
  /** Reminders resume on this date. Null: paused until resumed by hand. */
  paused_until: DateOnly | null
  paused_at: Timestamp | null
  created_at: Timestamp
  updated_at: Timestamp
}

export interface BillRow {
  id: Uuid
  org_id: Uuid
  customer_id: Uuid
  /** Unique per org. */
  bill_no: string
  bill_date: DateOnly
  due_date: DateOnly
  /** Billed amount, rupees with paise. */
  amount: number
  /** What Tally says is still owed. Zero once paid. */
  outstanding_amount: number
  status: BillStatus
  is_paused: boolean
  paused_reason: string | null
  paused_until: DateOnly | null
  paused_at: Timestamp | null
  first_synced_at: Timestamp
  last_synced_at: Timestamp
  paid_at: Timestamp | null
}

export interface ReminderRuleRow {
  id: Uuid
  org_id: Uuid
  stage: ReminderStage
  /** Days after the due date: 0, 10, 25. */
  offset_days: number
  channels: ChannelKind[]
  is_active: boolean
}

export interface MessageTemplateRow {
  id: Uuid
  org_id: Uuid
  stage: ReminderStage
  channel: ChannelKind
  name: string
  /** Email only. */
  subject: string | null
  /** With {{party_name}}, {{bill_no}}, {{amount}}, {{due_date}}, {{days_overdue}}, {{org_name}}. */
  body: string
  meta_status: TemplateStatus
  /** The one template used for its stage and channel. */
  is_active: boolean
  updated_at: Timestamp
}

/**
 * One row per bill, stage and channel: unique (bill_id, stage, channel), so a reminder can
 * never be sent twice. A skipped stage has one row with a null channel.
 */
export interface ReminderRow {
  id: Uuid
  org_id: Uuid
  bill_id: Uuid
  customer_id: Uuid
  stage: ReminderStage
  channel: ChannelKind | null
  recipient: string | null
  template_id: Uuid | null
  rendered_body: string | null
  status: ReminderStatus
  skip_reason: SkipReason | null
  failure_reason: string | null
  provider_message_id: string | null
  /** The stage's date under the rules (due date + offset). */
  scheduled_for: DateOnly
  sent_at: Timestamp | null
  delivered_at: Timestamp | null
  failed_at: Timestamp | null
  created_at: Timestamp
}

export interface SyncRunRow {
  id: Uuid
  org_id: Uuid
  started_at: Timestamp
  finished_at: Timestamp | null
  status: SyncStatus
  bills_received: number
  bills_created: number
  bills_updated: number
  bills_closed: number
  error: string | null
}

export interface ConnectorKeyRow {
  id: Uuid
  org_id: Uuid
  /** sha256 of the key; the key itself is shown once, when created. */
  hashed_key: string
  label: string
  last_used_at: Timestamp | null
  created_at: Timestamp
}

export interface Tables {
  organizations: OrganizationRow
  profiles: ProfileRow
  customers: CustomerRow
  bills: BillRow
  reminder_rules: ReminderRuleRow
  message_templates: MessageTemplateRow
  reminders: ReminderRow
  sync_runs: SyncRunRow
  connector_keys: ConnectorKeyRow
}
export type TableName = keyof Tables

/* ── Views ────────────────────────────────────────────────────────────── */

/** A stage's outcome, rolled up across channels. */
export type StageState = 'upcoming' | 'sent' | 'delivered' | 'failed' | 'skipped'

export interface StageChannelStatus {
  channel: ChannelKind
  status: Exclude<ReminderStatus, 'skipped'>
  recipient: string | null
  /** When the status last changed. */
  at: Timestamp
  failure_reason: string | null
}

/** One element of `reminder_stages` (jsonb in Postgres): always R1, R2, R3 in order. */
export interface StageStatus {
  stage: ReminderStage
  /** Due date + offset. */
  scheduled_for: DateOnly
  state: StageState
  skip_reason: SkipReason | null
  sent_at: Timestamp | null
  delivered_at: Timestamp | null
  failed_at: Timestamp | null
  skipped_at: Timestamp | null
  channels: StageChannelStatus[]
}

/** Open bills with everything the ledger and the reminder track need, in one read. */
export interface OutstandingBillRow {
  id: Uuid
  org_id: Uuid
  customer_id: Uuid
  customer_name: string
  bill_no: string
  bill_date: DateOnly
  due_date: DateOnly
  amount: number
  outstanding_amount: number
  last_synced_at: Timestamp
  /** Negative: not yet due. */
  days_overdue: number
  ageing_bucket: AgeingBucketKind
  has_whatsapp: boolean
  has_email: boolean
  missing_contact: boolean
  /** Effective pause: the bill's own (wins) or its customer's. Expired pauses don't count. */
  is_paused: boolean
  paused_scope: 'bill' | 'customer' | null
  paused_reason: string | null
  paused_until: DateOnly | null
  paused_at: Timestamp | null
  /** Null when every stage is decided or nothing can be sent (missing contact). */
  next_reminder_stage: ReminderStage | null
  /** Null while paused with no resume date. */
  next_reminder_date: DateOnly | null
  reminder_stages: [StageStatus, StageStatus, StageStatus]
}

/** Per customer: what they owe and whether they are being chased. */
export interface CustomerOutstandingRow {
  customer_id: Uuid
  org_id: Uuid
  display_name: string
  tally_ledger_name: string
  phone: string | null
  email: string | null
  whatsapp_opt_in: boolean
  has_whatsapp: boolean
  has_email: boolean
  missing_contact: boolean
  open_bill_count: number
  total_outstanding: number
  overdue_bill_count: number
  overdue_amount: number
  oldest_due_date: DateOnly | null
  /** Days overdue of the oldest open bill; negative when nothing is due yet. Null with no open bills. */
  oldest_days_overdue: number | null
  /** Customer pause, or every open bill paused one by one. */
  is_paused: boolean
  paused_scope: 'customer' | 'all_bills' | null
  paused_reason: string | null
  /** The earliest date any of it resumes. Null: until resumed by hand. */
  paused_until: DateOnly | null
  paused_bill_count: number
  /** Open bills whose latest reminder failed on every channel. */
  failed_bill_count: number
  next_reminder_date: DateOnly | null
  last_reminder_at: Timestamp | null
}

export interface Views {
  v_outstanding_bills: OutstandingBillRow
  v_customer_outstanding: CustomerOutstandingRow
}
export type ViewName = keyof Views
