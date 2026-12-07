import { addDays } from '@/lib/format'
import type { ChannelKind, DateOnly, ReminderStage } from '@/types/database'

/**
 * Reminder rules from the signed proposal, shared by the seed, the views, the UI and the
 * reminder engine, so "what goes out when" is decided in exactly one place.
 */

export const STAGES: readonly ReminderStage[] = [1, 2, 3]
/** R1 on the due date, R2 ten days after, R3 twenty-five days after. */
export const STAGE_OFFSET: Record<ReminderStage, number> = { 1: 0, 2: 10, 3: 25 }

export const stageDate = (dueDate: DateOnly, stage: ReminderStage): DateOnly =>
  addDays(dueDate, STAGE_OFFSET[stage])

/* ── Pauses ───────────────────────────────────────────────────────────── */

export interface PauseFields {
  is_paused: boolean
  paused_until: DateOnly | null
}

/** A pause holds until its resume date; reminders resume on that date. */
export function isPauseActive(p: PauseFields, today: DateOnly): boolean {
  return p.is_paused && (p.paused_until === null || p.paused_until > today)
}

/* ── Channels ─────────────────────────────────────────────────────────── */

export interface ContactFields {
  phone: string | null
  email: string | null
  whatsapp_opt_in: boolean
}

/** WhatsApp needs a number and an opt-in; email needs an address. */
export function availableChannels(c: ContactFields): ChannelKind[] {
  const channels: ChannelKind[] = []
  if (c.phone && c.whatsapp_opt_in) channels.push('whatsapp')
  if (c.email) channels.push('email')
  return channels
}

/* ── Catch-up ─────────────────────────────────────────────────────────── */

export interface RunPlan {
  send: ReminderStage | null
  /** Skipped as superseded. */
  skip: ReminderStage[]
}

/**
 * What the engine does for one bill on one run day. Of the stages that are due and not yet
 * decided, only the latest is sent; earlier ones are logged as skipped. A bill that arrives
 * late from Tally, or comes out of a pause, gets one reminder that fits how late it is,
 * never a burst of three.
 */
export function planRun(
  dueDate: DateOnly,
  decided: ReadonlySet<ReminderStage>,
  day: DateOnly,
): RunPlan {
  const due = STAGES.filter((s) => !decided.has(s) && stageDate(dueDate, s) <= day)
  const send = due[due.length - 1] ?? null
  return { send, skip: due.slice(0, -1) }
}

export interface NextReminder {
  stage: ReminderStage
  /** Null while paused with no resume date. */
  date: DateOnly | null
}

/**
 * The next reminder a bill will get under the rules. `pause` is the effective pause, if any:
 * reminders pick up on its resume date (catch-up applies then).
 */
export function nextReminder(
  dueDate: DateOnly,
  decided: ReadonlySet<ReminderStage>,
  today: DateOnly,
  pause: { until: DateOnly | null } | null = null,
): NextReminder | null {
  const from = pause ? pause.until : today
  const day = from ?? today
  const plan = planRun(dueDate, decided, day)
  if (plan.send) return { stage: plan.send, date: from }
  const later = STAGES.find((s) => !decided.has(s) && stageDate(dueDate, s) > day)
  if (!later) return null
  return { stage: later, date: pause && !pause.until ? null : stageDate(dueDate, later) }
}
