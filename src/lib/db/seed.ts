import { addDays, daysBetween, formatDate, formatINR } from '@/lib/format'
import type {
  BillRow,
  ChannelKind,
  CustomerRow,
  DateOnly,
  MessageTemplateRow,
  ReminderRow,
  ReminderStage,
  SyncRunRow,
  Timestamp,
} from '@/types/database'

import { availableChannels, planRun, STAGE_OFFSET, stageDate } from './rules'
import { renderTemplate } from './templates'
import type { TableData } from './views'

/**
 * The demo database: one distributor, ~40 customers, ~150 bills, three days of Tally syncs
 * and the reminder history the rules would have produced. Dates are relative to `today`, so
 * the story always looks current, and everything is deterministic for a given seed.
 *
 * Reminder history is not invented: each bill is run through the same `planRun` catch-up rule
 * the engine uses, day by day, from the day it arrived from Tally. The story it tells:
 * - most customers pay within a reminder or two; a few big accounts carry old bills;
 * - three customers can't be reminded (no contact, or a phone that never opted in);
 * - one WhatsApp number isn't on WhatsApp (every reminder fails), one mailbox bounces;
 * - some bills arrived late from Tally, so earlier stages were skipped as superseded;
 * - one customer is paused until they return, one indefinitely, one pause already ended;
 * - a few bills are paused on their own (disputes, cheques promised);
 * - reminders that went out this morning are still awaiting delivery.
 */

export const SEED_ORG_ID = 'org_nka'
export const SEED_OWNER_ID = 'usr_owner'
export const SEED_STAFF_ID = 'usr_accounts'
/** A second organisation, only there to prove one org never sees another's rows. */
export const OTHER_ORG_ID = 'org_kpm'
export const OTHER_OWNER_ID = 'usr_kpm_owner'

const ORG_NAME = 'N K Anand Distributors'

export interface SeedOptions {
  today: DateOnly
  now?: Date
  /** ~150 by default. The design page uses 1,000 to stress the ledger. */
  billCount?: number
  seed?: number
}

/* ── Helpers ──────────────────────────────────────────────────────────── */

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A wall-clock time in IST on a calendar date, as an ISO timestamp. */
const ist = (date: DateOnly, hhmm: string): Timestamp =>
  new Date(`${date}T${hhmm}:00+05:30`).toISOString()

const plusMinutes = (ts: Timestamp, minutes: number): Timestamp =>
  new Date(new Date(ts).getTime() + minutes * 60_000).toISOString()

const pad = (n: number, width: number) => String(n).padStart(width, '0')

function slug(name: string) {
  return name
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z]+/g, '')
    .slice(0, 16)
}

/** Indian financial year of a date: April to March, e.g. "26-27". */
function financialYear(date: DateOnly): string {
  const year = Number(date.slice(0, 4))
  const start = Number(date.slice(5, 7)) >= 4 ? year : year - 1
  return `${pad(start % 100, 2)}-${pad((start + 1) % 100, 2)}`
}

/* ── Customers ────────────────────────────────────────────────────────── */

type Contact = 'full' | 'whatsapp_only' | 'email_only' | 'not_opted_in' | 'phone_not_opted' | 'none'

interface CustomerSpec {
  name: string
  contact: Contact
  /** Credit days: bill date to due date. */
  credit: number
  /** Share of the remaining bills this customer gets. */
  weight: number
  trait?: 'bad_whatsapp' | 'bouncing_email'
}

// prettier-ignore
const CUSTOMERS: CustomerSpec[] = [
  { name: 'Shree Ganesh Traders', contact: 'full', credit: 30, weight: 5 },
  { name: 'Agarwal Distributors', contact: 'full', credit: 45, weight: 6 },
  { name: 'Balaji Enterprises', contact: 'full', credit: 30, weight: 3 },
  { name: 'Mahalaxmi Agencies', contact: 'full', credit: 30, weight: 1 },
  { name: 'Om Sai Provision Store', contact: 'whatsapp_only', credit: 15, weight: 2 },
  { name: 'Patel Brothers & Co.', contact: 'full', credit: 45, weight: 4 },
  { name: 'Sharma Medical Hall', contact: 'email_only', credit: 30, weight: 2 },
  { name: 'Krishna Kirana Mart', contact: 'whatsapp_only', credit: 15, weight: 2 },
  { name: 'Jain Hardware Mart', contact: 'full', credit: 30, weight: 2 },
  { name: 'Gupta General Stores', contact: 'none', credit: 15, weight: 1 },
  { name: 'Sri Venkateswara Agencies', contact: 'full', credit: 30, weight: 3 },
  { name: 'Kapoor & Sons', contact: 'not_opted_in', credit: 30, weight: 2 },
  { name: 'New India Traders', contact: 'full', credit: 45, weight: 5 },
  { name: 'Rajdhani Wholesale', contact: 'full', credit: 30, weight: 4 },
  { name: 'Annapurna Foods', contact: 'whatsapp_only', credit: 15, weight: 1, trait: 'bad_whatsapp' },
  { name: 'Vardhman Textiles', contact: 'full', credit: 45, weight: 3 },
  { name: 'Laxmi Narayan Stores', contact: 'email_only', credit: 30, weight: 1 },
  { name: 'Siddhi Vinayak Enterprises', contact: 'full', credit: 30, weight: 2, trait: 'bouncing_email' },
  { name: 'Bharat Electricals', contact: 'full', credit: 30, weight: 2 },
  { name: 'Royal Pharma Distributors', contact: 'full', credit: 30, weight: 3 },
  { name: 'Saraswati Book Depot', contact: 'full', credit: 30, weight: 1 },
  { name: 'Sai Krupa Traders', contact: 'none', credit: 15, weight: 1 },
  { name: 'Durga Enterprises', contact: 'phone_not_opted', credit: 30, weight: 1 },
  { name: 'Mehta Trading Co.', contact: 'full', credit: 45, weight: 3 },
  { name: 'Hari Om Steel', contact: 'full', credit: 30, weight: 2 },
  { name: 'Ganpati Plastics', contact: 'email_only', credit: 30, weight: 1 },
  { name: 'Navkar Fabrics', contact: 'full', credit: 45, weight: 2 },
  { name: 'Shiv Shakti Motors', contact: 'whatsapp_only', credit: 30, weight: 2 },
  { name: 'Anand Dairy Supplies', contact: 'full', credit: 15, weight: 2 },
  { name: 'Tirupati Packaging', contact: 'full', credit: 30, weight: 0 },
  { name: 'Kaveri Agro Foods', contact: 'full', credit: 30, weight: 2 },
  { name: 'Deccan Paints', contact: 'whatsapp_only', credit: 30, weight: 1 },
  { name: 'Madhav Medicos', contact: 'full', credit: 30, weight: 2 },
  { name: 'Surya Lighting House', contact: 'full', credit: 30, weight: 1 },
  { name: 'Yamuna Sanitary', contact: 'full', credit: 45, weight: 1 },
  { name: 'Pooja Stationers', contact: 'email_only', credit: 15, weight: 1 },
  { name: 'Neelkanth Hardware', contact: 'full', credit: 30, weight: 1 },
  { name: 'Ambika Cloth Centre', contact: 'full', credit: 45, weight: 3 },
  { name: 'Vijay Sales Corp.', contact: 'full', credit: 30, weight: 2 },
  { name: 'Rathi Spices', contact: 'full', credit: 30, weight: 2 },
]

// prettier-ignore
const EXTRA_NAMES = [
  'Goyal Brothers', 'Kohinoor Crockery', 'Unique Auto Parts', 'Mangalam Jewellers',
  'Shubh Labh Traders', 'Prakash Tyres', 'Ashirwad Electronics', 'Nandini Garments',
]

interface CustomerPause {
  reason: string
  /** Days from today. */
  from: number
  until: number | null
}

const CUSTOMER_PAUSES: Record<string, CustomerPause> = {
  'Mahalaxmi Agencies': {
    reason: 'Owner travelling; promised payment on return',
    from: -6,
    until: 8,
  },
  'Yamuna Sanitary': {
    reason: 'Matter with our lawyer; no reminders for now',
    from: -12,
    until: null,
  },
  // Already over: reminders picked up again three days ago, with catch-up.
  'Saraswati Book Depot': { reason: 'Shop closed for renovation', from: -24, until: -3 },
}

/* ── Bills ────────────────────────────────────────────────────────────── */

interface BillPlan {
  customer: string
  /** Days overdue today; negative: not yet due. */
  days: number
  paidAfter?: number
  /** Arrived from Tally this many days after its due date. */
  syncedAfterDue?: number
  pause?: { reason: string | null; from: number; until: number | null }
}

const CHEQUE_PROMISED = { reason: 'Cheque promised for both bills', from: -2, until: 5 }

/** Bills that carry the story; the rest are generated around them. */
const STORY_BILLS: BillPlan[] = [
  { customer: 'Tirupati Packaging', days: 6, pause: CHEQUE_PROMISED },
  { customer: 'Tirupati Packaging', days: 14, pause: CHEQUE_PROMISED },
  { customer: 'Mahalaxmi Agencies', days: 4 },
  { customer: 'Mahalaxmi Agencies', days: 12 },
  { customer: 'Mahalaxmi Agencies', days: 27 },
  { customer: 'Gupta General Stores', days: 3 },
  { customer: 'Gupta General Stores', days: 30 },
  { customer: 'Durga Enterprises', days: 15 },
  { customer: 'Annapurna Foods', days: 11 },
  { customer: 'Annapurna Foods', days: 26 },
  { customer: 'Siddhi Vinayak Enterprises', days: 13 },
  { customer: 'Saraswati Book Depot', days: 30 },
  { customer: 'Yamuna Sanitary', days: 40 },
  { customer: 'Yamuna Sanitary', days: 18 },
  { customer: 'Agarwal Distributors', days: 28, syncedAfterDue: 27 },
  { customer: 'New India Traders', days: 16, syncedAfterDue: 12 },
  { customer: 'Mehta Trading Co.', days: 11, syncedAfterDue: 11 },
  {
    customer: 'Patel Brothers & Co.',
    days: 19,
    pause: { reason: 'Disputed rate on 3 items', from: -5, until: null },
  },
  {
    customer: 'Vardhman Textiles',
    days: 33,
    pause: { reason: 'Credit note pending', from: -4, until: 6 },
  },
  {
    customer: 'Royal Pharma Distributors',
    days: 8,
    pause: { reason: 'Cheque promised', from: -1, until: 4 },
  },
  // Reminders going out this morning: R1, R2 and R3 days.
  { customer: 'Balaji Enterprises', days: 0 },
  { customer: 'Jain Hardware Mart', days: 0 },
  { customer: 'Shree Ganesh Traders', days: 10 },
  { customer: 'Rajdhani Wholesale', days: 25 },
]

type Bucket = 'paid' | 'not_due' | 'due_today' | 'd1_9' | 'd10_24' | 'd25'
const BUCKET_SHARE: Record<Bucket, number> = {
  paid: 0.12,
  not_due: 0.25,
  due_today: 0.04,
  d1_9: 0.19,
  d10_24: 0.21,
  d25: 0.19,
}
const bucketOf = (days: number): Bucket =>
  days < 0
    ? 'not_due'
    : days === 0
      ? 'due_today'
      : days <= 9
        ? 'd1_9'
        : days <= 24
          ? 'd10_24'
          : 'd25'

/* ── Templates ────────────────────────────────────────────────────────── */

type TemplateSeed = Omit<MessageTemplateRow, 'id' | 'org_id' | 'updated_at'>

const TEMPLATES: TemplateSeed[] = [
  {
    stage: 1,
    channel: 'whatsapp',
    name: 'payment_due_today',
    subject: null,
    body: 'Hello {{party_name}}, a friendly reminder from {{org_name}}: bill {{bill_no}} for {{amount}} is due today ({{due_date}}). If you have already paid, please ignore this message. Thank you!',
    meta_status: 'approved',
    is_active: true,
  },
  {
    stage: 2,
    channel: 'whatsapp',
    name: 'payment_overdue_followup',
    subject: null,
    body: 'Hello {{party_name}}, bill {{bill_no}} for {{amount}} was due on {{due_date}} and is now {{days_overdue}} days overdue. Please arrange payment at the earliest, or reply here if anything on the bill needs checking. – {{org_name}}',
    meta_status: 'approved',
    is_active: true,
  },
  {
    stage: 3,
    channel: 'whatsapp',
    name: 'payment_final_reminder',
    subject: null,
    body: 'Dear {{party_name}}, this is a final reminder. Bill {{bill_no}} for {{amount}} is {{days_overdue}} days overdue (due {{due_date}}). Please clear it within 3 days to avoid a hold on further supplies. – {{org_name}}',
    meta_status: 'approved',
    is_active: true,
  },
  {
    stage: 1,
    channel: 'email',
    name: 'Due today',
    subject: 'Bill {{bill_no}} is due today',
    body: 'Dear {{party_name}},\n\nThis is a friendly reminder that bill {{bill_no}} for {{amount}} is due today, {{due_date}}.\n\nIf you have already made the payment, please ignore this email.\n\nRegards,\nAccounts, {{org_name}}',
    meta_status: 'approved',
    is_active: true,
  },
  {
    stage: 2,
    channel: 'email',
    name: 'Overdue follow-up',
    subject: 'Reminder: bill {{bill_no}} is {{days_overdue}} days overdue',
    body: 'Dear {{party_name}},\n\nBill {{bill_no}} for {{amount}} was due on {{due_date}} and is now {{days_overdue}} days overdue. Please arrange the payment at the earliest, or reply to this email if anything on the bill needs checking.\n\nRegards,\nAccounts, {{org_name}}',
    meta_status: 'approved',
    is_active: true,
  },
  {
    stage: 3,
    channel: 'email',
    name: 'Final reminder',
    subject: 'Final reminder: bill {{bill_no}}, {{amount}} outstanding',
    body: 'Dear {{party_name}},\n\nThis is our final reminder for bill {{bill_no}} for {{amount}}, due on {{due_date}} and now {{days_overdue}} days overdue. Please clear the payment within 3 days to avoid a hold on further supplies.\n\nRegards,\nAccounts, {{org_name}}',
    meta_status: 'approved',
    is_active: true,
  },
  {
    stage: 3,
    channel: 'whatsapp',
    name: 'payment_final_reminder_hi',
    subject: null,
    body: 'नमस्ते {{party_name}}, बिल {{bill_no}} की राशि {{amount}} {{days_overdue}} दिन से बकाया है। कृपया 3 दिन में भुगतान करें। – {{org_name}}',
    meta_status: 'pending',
    is_active: false,
  },
  {
    stage: 1,
    channel: 'whatsapp',
    name: 'payment_due_today_upi',
    subject: null,
    body: 'Hello {{party_name}}, bill {{bill_no}} for {{amount}} is due today. Pay by UPI to nkanand@upi and reply with the reference. – {{org_name}}',
    meta_status: 'draft',
    is_active: false,
  },
  {
    stage: 2,
    channel: 'whatsapp',
    name: 'overdue_notice_v1',
    subject: null,
    body: 'URGENT: {{party_name}}, your payment of {{amount}} is overdue. Pay now.',
    meta_status: 'rejected',
    is_active: false,
  },
]

const FAILURES: Record<ChannelKind, { permanent: string; transient: string }> = {
  whatsapp: {
    permanent: 'Message undeliverable: this number is not on WhatsApp (131026)',
    transient: 'Message expired before delivery (131049)',
  },
  email: {
    permanent: 'Mailbox unavailable (550 5.1.1)',
    transient: 'Recipient server deferred the message for too long (421)',
  },
}

/* ── Seed ─────────────────────────────────────────────────────────────── */

interface SeedCustomer {
  row: CustomerRow
  spec: CustomerSpec
}

export function seedDatabase({
  today,
  now = new Date(),
  billCount = 150,
  seed = 7,
}: SeedOptions): TableData {
  const rand = mulberry32(seed)
  const between = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1))
  const hex = (len: number) =>
    Array.from({ length: len }, () => Math.floor(rand() * 16).toString(16)).join('')
  const nowIso = now.toISOString()
  const created = ist(addDays(today, -400), '11:00')

  /* Customers */
  const extraCount = Math.max(
    0,
    Math.round((billCount * CUSTOMERS.length) / 150) - CUSTOMERS.length,
  )
  const specs: CustomerSpec[] = [
    ...CUSTOMERS,
    ...Array.from({ length: extraCount }, (_, i): CustomerSpec => {
      const base = EXTRA_NAMES[i % EXTRA_NAMES.length] ?? 'Goyal Brothers'
      const round = Math.floor(i / EXTRA_NAMES.length)
      const r = rand()
      return {
        name: round === 0 ? base : `${base} ${String(round + 1)}`,
        contact: r < 0.6 ? 'full' : r < 0.75 ? 'whatsapp_only' : r < 0.92 ? 'email_only' : 'none',
        credit: [15, 30, 45][between(0, 2)] ?? 30,
        weight: between(1, 3),
      }
    }),
  ]
  const customers: SeedCustomer[] = specs.map((spec, i) => {
    const c = spec.contact
    const phone =
      c === 'full' || c === 'whatsapp_only' || c === 'not_opted_in' || c === 'phone_not_opted'
        ? `+91${String(between(6, 9))}${pad(between(0, 999_999_999), 9)}`
        : null
    const email =
      c === 'full' || c === 'email_only' || c === 'not_opted_in'
        ? `accounts@${slug(spec.name)}.in`
        : null
    const pause = CUSTOMER_PAUSES[spec.name]
    return {
      spec,
      row: {
        id: `cus_${pad(i + 1, 3)}`,
        org_id: SEED_ORG_ID,
        tally_ledger_name: spec.name.toUpperCase(),
        display_name: spec.name,
        phone,
        email,
        whatsapp_opt_in: c === 'full' || c === 'whatsapp_only',
        is_paused: pause !== undefined,
        paused_reason: pause?.reason ?? null,
        paused_until: pause?.until != null ? addDays(today, pause.until) : null,
        paused_at: pause ? ist(addDays(today, pause.from), '09:15') : null,
        created_at: created,
        updated_at: pause ? ist(addDays(today, pause.from), '09:15') : created,
      },
    }
  })
  const customerByName = new Map(customers.map((c) => [c.spec.name, c]))

  /* Bill plans: the story first, then quotas per bucket filled around it. */
  const quotas = Object.fromEntries(
    (Object.keys(BUCKET_SHARE) as Bucket[]).map((b) => [
      b,
      Math.round(billCount * BUCKET_SHARE[b]),
    ]),
  ) as Record<Bucket, number>
  const story = billCount >= 100 ? STORY_BILLS : []
  for (const plan of story) quotas[bucketOf(plan.days)] -= 1
  const total = Object.values(quotas).reduce((s, n) => s + n, 0) + story.length
  quotas.not_due += billCount - total

  const randomDays = (bucket: Exclude<Bucket, 'paid'>) =>
    bucket === 'not_due'
      ? -between(1, 21)
      : bucket === 'due_today'
        ? 0
        : bucket === 'd1_9'
          ? between(1, 9)
          : bucket === 'd10_24'
            ? between(10, 24)
            : between(25, 58)

  const generated: Omit<BillPlan, 'customer'>[] = []
  for (const bucket of Object.keys(quotas) as Bucket[]) {
    for (let i = 0; i < Math.max(0, quotas[bucket]); i++) {
      if (bucket === 'paid') {
        const days = between(5, 45)
        generated.push({ days, paidAfter: Math.min(days - 1, between(-3, 32)) })
      } else {
        generated.push({ days: randomDays(bucket) })
      }
    }
  }
  // Shuffle so customers get a mix of buckets.
  for (let i = generated.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const a = generated[i]
    const b = generated[j]
    if (a && b) {
      generated[i] = b
      generated[j] = a
    }
  }
  // Every customer gets at least one bill, then the rest go by weight.
  const covered = new Set(story.map((p) => p.customer))
  const eligible = customers.filter((c) => c.spec.weight > 0)
  const weightTotal = eligible.reduce((s, c) => s + c.spec.weight, 0)
  const byWeight = () => {
    let r = rand() * weightTotal
    for (const c of eligible) {
      r -= c.spec.weight
      if (r < 0) return c
    }
    return eligible[eligible.length - 1] ?? customers[0]
  }
  const uncovered = eligible.filter((c) => !covered.has(c.spec.name))
  const plans: BillPlan[] = [
    ...story,
    ...generated.map((g, i) => ({
      ...g,
      customer: (uncovered[i] ?? byWeight())?.spec.name ?? CUSTOMERS[0]?.name ?? '',
    })),
  ]

  /* Bills */
  const lastSync = new Date(now.getTime() - 12 * 60_000).toISOString()
  const drafts = plans.flatMap((plan) => {
    const customer = customerByName.get(plan.customer)
    if (!customer) return []
    const dueDate = addDays(today, -plan.days)
    const billDate =
      [addDays(dueDate, -customer.spec.credit), addDays(today, -between(0, 2))].sort()[0] ?? dueDate
    const amount = Math.round((3_500 + rand() * rand() * 4_20_000) * 100) / 100
    const paidDay = plan.paidAfter !== undefined ? addDays(dueDate, plan.paidAfter) : null
    const partial = !paidDay && plan.days > 3 && rand() < 0.1
    const outstanding = paidDay
      ? 0
      : partial
        ? Math.round((amount - Math.floor((amount * (0.2 + rand() * 0.4)) / 1000) * 1000) * 100) /
          100
        : amount
    const syncedOn =
      plan.syncedAfterDue !== undefined
        ? addDays(dueDate, plan.syncedAfterDue)
        : addDays(billDate, between(0, 1))
    const firstSync = ist(syncedOn, '10:40')
    return [
      {
        plan,
        customer,
        row: {
          id: '',
          org_id: SEED_ORG_ID,
          customer_id: customer.row.id,
          bill_no: '',
          bill_date: billDate,
          due_date: dueDate,
          amount,
          outstanding_amount: outstanding,
          status: paidDay ? 'paid' : 'open',
          is_paused: plan.pause !== undefined,
          paused_reason: plan.pause?.reason ?? null,
          paused_until: plan.pause?.until != null ? addDays(today, plan.pause.until) : null,
          paused_at: plan.pause ? ist(addDays(today, plan.pause.from), '09:15') : null,
          first_synced_at: firstSync < nowIso ? firstSync : lastSync,
          last_synced_at: paidDay ? ist(paidDay, '18:10') : lastSync,
          paid_at: paidDay ? ist(paidDay, '18:10') : null,
        } satisfies BillRow,
      },
    ]
  })
  // Bill numbers run in bill-date order within each financial year, with gaps for
  // invoices to customers who pay cash.
  drafts.sort((a, b) =>
    a.row.bill_date < b.row.bill_date ? -1 : a.row.bill_date > b.row.bill_date ? 1 : 0,
  )
  const counters = new Map<string, number>()
  drafts.forEach((d, i) => {
    const fy = financialYear(d.row.bill_date)
    const n = (counters.get(fy) ?? 1180) + between(1, 6)
    counters.set(fy, n)
    d.row.id = `bill_${pad(i + 1, 4)}`
    d.row.bill_no = `NKA/${fy}/${pad(n, 4)}`
  })

  /* Templates and rules */
  const templates: MessageTemplateRow[] = TEMPLATES.map((t, i) => ({
    ...t,
    id: `tpl_${pad(i + 1, 2)}`,
    org_id: SEED_ORG_ID,
    updated_at: ist(addDays(today, -between(20, 90)), '16:00'),
  }))
  const activeTemplate = (stage: ReminderStage, channel: ChannelKind) =>
    templates.find((t) => t.is_active && t.stage === stage && t.channel === channel)

  /* Reminder history: the engine's catch-up rule, run day by day. */
  const reminders: ReminderRow[] = []
  let reminderSeq = 0
  const push = (row: Omit<ReminderRow, 'id' | 'org_id'>) => {
    reminderSeq += 1
    reminders.push({ ...row, id: `rem_${pad(reminderSeq, 5)}`, org_id: SEED_ORG_ID })
  }
  const runTime = (day: DateOnly): Timestamp => {
    const t = ist(day, '10:00')
    return t < nowIso
      ? plusMinutes(t, between(0, 9))
      : new Date(now.getTime() - 20 * 60_000).toISOString()
  }

  for (const { row: bill, customer } of drafts) {
    const c = customer.row
    const channels = availableChannels(c)
    const windows: { from: DateOnly; to: DateOnly | null }[] = []
    if (bill.paused_at) windows.push({ from: bill.paused_at.slice(0, 10), to: bill.paused_until })
    if (c.paused_at) windows.push({ from: c.paused_at.slice(0, 10), to: c.paused_until })
    const pausedOn = (day: DateOnly) =>
      windows.some((w) => day >= w.from && (w.to === null || day < w.to))

    const start = [bill.first_synced_at.slice(0, 10), bill.due_date].sort().at(-1) ?? bill.due_date
    const end = bill.paid_at ? addDays(bill.paid_at.slice(0, 10), -1) : today
    const decided = new Set<ReminderStage>()
    for (let day = start; day <= end; day = addDays(day, 1)) {
      if (pausedOn(day)) continue
      const { send, skip } = planRun(bill.due_date, decided, day)
      if (!send) continue
      const at = runTime(day)
      for (const stage of skip) {
        decided.add(stage)
        push({
          bill_id: bill.id,
          customer_id: c.id,
          stage,
          channel: null,
          recipient: null,
          template_id: null,
          rendered_body: null,
          status: 'skipped',
          skip_reason: 'superseded',
          failure_reason: null,
          provider_message_id: null,
          scheduled_for: stageDate(bill.due_date, stage),
          sent_at: null,
          delivered_at: null,
          failed_at: null,
          created_at: at,
        })
      }
      decided.add(send)
      if (channels.length === 0) {
        push({
          bill_id: bill.id,
          customer_id: c.id,
          stage: send,
          channel: null,
          recipient: null,
          template_id: null,
          rendered_body: null,
          status: 'skipped',
          skip_reason: 'missing_contact',
          failure_reason: null,
          provider_message_id: null,
          scheduled_for: stageDate(bill.due_date, send),
          sent_at: null,
          delivered_at: null,
          failed_at: null,
          created_at: at,
        })
        continue
      }
      for (const channel of channels) {
        const template = activeTemplate(send, channel)
        const recipient = channel === 'whatsapp' ? c.phone : c.email
        const isToday = day === today
        const permanent =
          (channel === 'whatsapp' && customer.spec.trait === 'bad_whatsapp') ||
          (channel === 'email' && customer.spec.trait === 'bouncing_email')
        const r = rand()
        const failed = permanent || (!isToday && r < 0.04)
        const status: ReminderRow['status'] = failed
          ? 'failed'
          : isToday && r < 0.6
            ? 'sent'
            : 'delivered'
        push({
          bill_id: bill.id,
          customer_id: c.id,
          stage: send,
          channel,
          recipient,
          template_id: template?.id ?? null,
          rendered_body: template
            ? renderTemplate(template.body, {
                party_name: c.display_name,
                bill_no: bill.bill_no,
                amount: formatINR(bill.outstanding_amount || bill.amount),
                due_date: formatDate(bill.due_date),
                days_overdue: String(daysBetween(bill.due_date, day)),
                org_name: ORG_NAME,
              })
            : null,
          status,
          skip_reason: null,
          failure_reason: failed
            ? permanent
              ? FAILURES[channel].permanent
              : FAILURES[channel].transient
            : null,
          provider_message_id:
            channel === 'whatsapp'
              ? `wamid.HBgM${hex(24).toUpperCase()}`
              : `<${hex(16)}@mail.nka-reminders.in>`,
          scheduled_for: stageDate(bill.due_date, send),
          sent_at: at,
          delivered_at: status === 'delivered' ? plusMinutes(at, between(1, 25)) : null,
          failed_at: failed ? plusMinutes(at, between(1, 4)) : null,
          created_at: at,
        })
      }
    }
  }

  /* Tally syncs: every 30 minutes through business hours, for three days. */
  const openCount = drafts.filter((d) => d.row.status === 'open').length
  const syncRuns: SyncRunRow[] = []
  const latest = new Date(now.getTime() - 12 * 60_000)
  for (
    let i = 0, t = latest.getTime();
    t > latest.getTime() - 3 * 86_400_000;
    i++, t -= 30 * 60_000
  ) {
    const started = new Date(t)
    const hour = Number(
      new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        hour12: false,
        timeZone: 'Asia/Kolkata',
      }).format(started),
    )
    if (i > 0 && (hour < 9 || hour >= 20)) continue
    const failed = i === 5 || i === 6 || (i > 20 && rand() < 0.05)
    const partial = !failed && i === 14
    const changed = between(0, 3)
    syncRuns.push({
      id: '',
      org_id: SEED_ORG_ID,
      started_at: started.toISOString(),
      finished_at: new Date(t + between(4, 40) * 1000).toISOString(),
      status: failed ? 'failed' : partial ? 'partial' : 'success',
      bills_received: failed ? 0 : openCount - (partial ? 2 : 0) + between(0, 1),
      bills_created: failed ? 0 : changed > 1 ? between(0, 2) : 0,
      bills_updated: failed ? 0 : changed,
      bills_closed: failed ? 0 : rand() < 0.15 ? 1 : 0,
      error: failed
        ? 'Tally not reachable: is Tally Prime open with the company loaded?'
        : partial
          ? '2 bills skipped: party ledger not found in Tally'
          : null,
    })
  }
  syncRuns.reverse().forEach((r, i) => (r.id = `sync_${pad(i + 1, 4)}`))

  /* A second organisation, only for isolation checks. */
  const other = seedOtherOrg(today)

  return {
    organizations: [
      {
        id: SEED_ORG_ID,
        name: ORG_NAME,
        timezone: 'Asia/Kolkata',
        sync_frequency_minutes: 30,
        created_at: created,
      },
      ...other.organizations,
    ],
    profiles: [
      {
        id: SEED_OWNER_ID,
        organization_id: SEED_ORG_ID,
        full_name: 'Neeraj K Anand',
        email: 'owner@nka-reminders.in',
        role: 'owner',
      },
      {
        id: SEED_STAFF_ID,
        organization_id: SEED_ORG_ID,
        full_name: 'Accounts desk',
        email: 'accounts@nka-reminders.in',
        role: 'staff',
      },
      ...other.profiles,
    ],
    customers: [...customers.map((c) => c.row), ...other.customers],
    bills: [...drafts.map((d) => d.row), ...other.bills],
    reminder_rules: ([1, 2, 3] as const).map((stage) => ({
      id: `rule_${String(stage)}`,
      org_id: SEED_ORG_ID,
      stage,
      offset_days: STAGE_OFFSET[stage],
      channels: ['whatsapp', 'email'],
      is_active: true,
    })),
    message_templates: templates,
    reminders: [...reminders, ...other.reminders],
    sync_runs: [...syncRuns, ...other.sync_runs],
    connector_keys: [
      {
        id: 'key_01',
        org_id: SEED_ORG_ID,
        hashed_key: `sha256:${hex(64)}`,
        label: 'Office PC · Tally Prime',
        last_used_at: latest.toISOString(),
        created_at: ist(addDays(today, -60), '12:30'),
      },
    ],
  }
}

/** A small, unrelated distributor. Nothing here may ever show up for the main org. */
function seedOtherOrg(
  today: DateOnly,
): Pick<
  TableData,
  'organizations' | 'profiles' | 'customers' | 'bills' | 'reminders' | 'sync_runs'
> {
  const at = ist(addDays(today, -30), '11:00')
  const customer = (id: string, name: string): CustomerRow => ({
    id,
    org_id: OTHER_ORG_ID,
    tally_ledger_name: name.toUpperCase(),
    display_name: name,
    phone: '+919811100000',
    email: `accounts@${slug(name)}.in`,
    whatsapp_opt_in: true,
    is_paused: false,
    paused_reason: null,
    paused_until: null,
    paused_at: null,
    created_at: at,
    updated_at: at,
  })
  const bill = (id: string, customerId: string, no: string, days: number): BillRow => ({
    id,
    org_id: OTHER_ORG_ID,
    customer_id: customerId,
    // Same number format as the main org: bill numbers are only unique within an org.
    bill_no: no,
    bill_date: addDays(today, -days - 30),
    due_date: addDays(today, -days),
    amount: 18_500,
    outstanding_amount: 18_500,
    status: 'open',
    is_paused: false,
    paused_reason: null,
    paused_until: null,
    paused_at: null,
    first_synced_at: at,
    last_synced_at: at,
    paid_at: null,
  })
  return {
    organizations: [
      {
        id: OTHER_ORG_ID,
        name: 'Kumar Paper Mart',
        timezone: 'Asia/Kolkata',
        sync_frequency_minutes: 60,
        created_at: at,
      },
    ],
    profiles: [
      {
        id: OTHER_OWNER_ID,
        organization_id: OTHER_ORG_ID,
        full_name: 'Kumar Paper Mart owner',
        email: 'owner@kumarpaper.in',
        role: 'owner',
      },
    ],
    customers: [
      customer('kpm_cus_1', 'Shree Ganesh Traders'),
      customer('kpm_cus_2', 'Classic Offset Printers'),
    ],
    bills: [
      bill('kpm_bill_1', 'kpm_cus_1', 'NKA/26-27/1181', 12),
      bill('kpm_bill_2', 'kpm_cus_1', 'KPM/26-27/0042', 3),
      bill('kpm_bill_3', 'kpm_cus_2', 'KPM/26-27/0043', -5),
    ],
    reminders: [
      {
        id: 'kpm_rem_1',
        org_id: OTHER_ORG_ID,
        bill_id: 'kpm_bill_1',
        customer_id: 'kpm_cus_1',
        stage: 2,
        channel: 'whatsapp',
        recipient: '+919811100000',
        template_id: null,
        rendered_body: 'Kumar Paper Mart: bill overdue.',
        status: 'delivered',
        skip_reason: null,
        failure_reason: null,
        provider_message_id: 'wamid.KPM1',
        scheduled_for: addDays(today, -2),
        sent_at: ist(addDays(today, -2), '10:00'),
        delivered_at: ist(addDays(today, -2), '10:03'),
        failed_at: null,
        created_at: ist(addDays(today, -2), '10:00'),
      },
    ],
    sync_runs: [
      {
        id: 'kpm_sync_1',
        org_id: OTHER_ORG_ID,
        started_at: ist(today, '09:00'),
        finished_at: ist(today, '09:01'),
        status: 'success',
        bills_received: 3,
        bills_created: 0,
        bills_updated: 1,
        bills_closed: 0,
        error: null,
      },
    ],
  }
}
