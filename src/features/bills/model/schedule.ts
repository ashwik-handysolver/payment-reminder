import { nextReminder, STAGE_OFFSET } from '@/lib/db'
import { daysBetween, formatDayMonth } from '@/lib/format'

import type { Bill, Channel, Delivery, Party, Pause, SkipReason, Stage, StageState } from '../types'

/** Business rule (R1 on the due date, R2 at +10 days, R3 at +25 days) lives in `@/lib/db`. */
export { STAGE_OFFSET }
export const CHANNEL_NAME: Record<Channel, string> = { whatsapp: 'WhatsApp', email: 'Email' }
export const STAGE_NAME: Record<Stage, string> = { 1: 'Friendly', 2: 'Follow-up', 3: 'Firm' }

/** The reminder track spans 7 days before the due date to 30 days after. */
export const TRACK_START_DAY = -7
export const TRACK_END_DAY = 30
const TRACK_SPAN = TRACK_END_DAY - TRACK_START_DAY

export type Severity = 'none' | 'due' | 'overdue' | 'late' | 'critical'

export function severityFor(days: number): Severity {
  if (days < 0) return 'none'
  if (days === 0) return 'due'
  if (days <= 9) return 'overdue'
  if (days <= 24) return 'late'
  return 'critical'
}

const SEVERITY_RANK: Record<Severity, number> = {
  none: 0,
  due: 1,
  overdue: 2,
  late: 3,
  critical: 4,
}
export const severityRank = (s: Severity) => SEVERITY_RANK[s]

/* ── Channels ─────────────────────────────────────────────────────────── */

export interface ChannelState {
  available: boolean
  /** Why it can't be used, for the tooltip. */
  reason?: string
}

export function channelStates(party: Party): Record<Channel, ChannelState> {
  return {
    whatsapp: !party.phone
      ? { available: false, reason: 'No WhatsApp number on file' }
      : !party.whatsappOptIn
        ? { available: false, reason: 'Not opted in to WhatsApp' }
        : { available: true },
    email: party.email
      ? { available: true }
      : { available: false, reason: 'No email address on file' },
  }
}

export function hasAnyChannel(party: Party): boolean {
  const c = channelStates(party)
  return c.whatsapp.available || c.email.available
}

/** A bill is paused by its own pause or by its customer's. The bill's own pause wins. */
export function effectivePause(
  bill: Bill,
  party: Party,
): { pause: Pause; scope: 'bill' | 'party' } | null {
  if (bill.paused) return { pause: bill.paused, scope: 'bill' }
  if (party.paused) return { pause: party.paused, scope: 'party' }
  return null
}

export function pauseLabel(pause: Pause): string {
  return pause.until ? `Paused until ${formatDayMonth(pause.until)}` : 'Paused'
}

/* ── Track ────────────────────────────────────────────────────────────── */

export type NodeState = StageState

export interface TrackNode {
  stage: Stage
  /** 0–1 along the track. */
  position: number
  /** YYYY-MM-DD the stage is (or was) due. */
  date: string
  state: NodeState
  /** When it actually went out; after catch-up this is later than `date`. */
  sentAt: string | null
  deliveries: Delivery[]
  skippedReason?: SkipReason
}

export interface TrackLabel {
  /** "R2 in 3d", "R3 sent", "Due in 6d", "Paused until 15 Dec". */
  text: string
  /** "31d overdue" / "Due today", in the severity colour. Null when not due. */
  age: string | null
}

export interface Track {
  nodes: TrackNode[]
  /** 0–1 along the track. Null once today is past the track's end (see `overflow`). */
  today: number | null
  /** Days since R3's date, once today is past the track's end; drawn as "+Nd" after R3. */
  overflow: number | null
  days: number
  severity: Severity
  paused: Pause | null
  label: TrackLabel
  /** Every stage decided, or the latest attempt failed: the automation has nothing left. */
  exhausted: boolean
  /** Channels whose latest attempt failed. */
  failedChannels: Channel[]
}

const position = (day: number) =>
  (Math.min(Math.max(day, TRACK_START_DAY), TRACK_END_DAY) - TRACK_START_DAY) / TRACK_SPAN

const STATE_VERB: Record<Exclude<NodeState, 'upcoming'>, string> = {
  delivered: 'sent',
  sent: 'sent',
  failed: 'failed',
  skipped: 'skipped',
}

export function buildTrack(bill: Bill, party: Party, today: string): Track {
  const days = daysBetween(bill.dueDate, today)
  const paused = effectivePause(bill, party)?.pause ?? null

  // Straight from the view's reminder_stages: no lookups, no recomputation.
  const nodes: TrackNode[] = bill.reminders.map((r) => ({
    stage: r.stage,
    position: position(STAGE_OFFSET[r.stage]),
    date: r.date,
    state: r.state,
    sentAt: r.sentAt,
    deliveries: r.deliveries,
    ...(r.skipReason ? { skippedReason: r.skipReason } : {}),
  }))

  const age = days < 0 ? null : days === 0 ? 'Due today' : `${String(days)}d overdue`
  let text: string
  if (paused) {
    text = pauseLabel(paused)
  } else if (days < 0) {
    text = `Due in ${String(-days)}d`
  } else {
    // The same rule the engine uses, so catch-up shows here as it will happen.
    const decided = new Set(nodes.filter((n) => n.state !== 'upcoming').map((n) => n.stage))
    const next = nextReminder(bill.dueDate, decided, today)
    const last = [...nodes].reverse().find((n) => n.state !== 'upcoming')
    if (next?.date) {
      const inDays = daysBetween(today, next.date)
      if (inDays <= 0) text = `R${String(next.stage)} today`
      else if (last?.state === 'failed') text = `R${String(last.stage)} failed`
      else text = `R${String(next.stage)} in ${String(inDays)}d`
    } else {
      text = last
        ? `R${String(last.stage)} ${STATE_VERB[last.state as Exclude<NodeState, 'upcoming'>]}`
        : 'No reminders'
    }
  }

  const lastAttempt = [...nodes]
    .reverse()
    .find((n) => n.state !== 'upcoming' && n.state !== 'skipped')
  const pastEnd = days > TRACK_END_DAY

  return {
    nodes,
    today: pastEnd ? null : position(days),
    overflow: pastEnd ? days - STAGE_OFFSET[3] : null,
    days,
    severity: severityFor(days),
    paused,
    label: { text, age },
    exhausted:
      days >= 0 && (nodes.every((n) => n.state !== 'upcoming') || lastAttempt?.state === 'failed'),
    failedChannels: (lastAttempt?.deliveries ?? [])
      .filter((d) => d.status === 'failed')
      .map((d) => d.channel),
  }
}

const joinAnd = (parts: string[]) =>
  parts.length <= 1
    ? (parts[0] ?? '')
    : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1) ?? ''}`

const SKIP_REASON_TEXT: Record<SkipReason, string> = {
  superseded: 'a later reminder was already due',
  missing_contact: 'no contact on file',
}

/** "R2 delivered on 17 Nov via WhatsApp": one node, for its accessible name. */
export function nodeLabel(node: TrackNode, paused: boolean): string {
  const r = `R${String(node.stage)}`
  const on = formatDayMonth(node.sentAt ?? node.date)
  const via = (status: Delivery['status']) =>
    joinAnd(node.deliveries.filter((d) => d.status === status).map((d) => CHANNEL_NAME[d.channel]))
  switch (node.state) {
    case 'delivered': {
      const failed = via('failed')
      return `${r} delivered on ${on} via ${via('delivered')}${failed ? `; ${failed} failed` : ''}`
    }
    case 'sent':
      return `${r} sent on ${on} via ${joinAnd(node.deliveries.map((d) => CHANNEL_NAME[d.channel]))}, awaiting delivery`
    case 'failed': {
      const error = node.deliveries.find((d) => d.error)?.error
      return `${r} failed on ${on} via ${via('failed')}${error ? `: ${error}` : ''}`
    }
    case 'skipped':
      return `${r} skipped${node.skippedReason ? `: ${SKIP_REASON_TEXT[node.skippedReason]}` : ''}`
    case 'upcoming':
      return `${r} due on ${on}${paused ? ', on hold while paused' : ''}`
  }
}

/**
 * The ledger's one-word status: the age past due ("57d"), "Today", or time to due ("in 5d").
 * Empty while paused: the row already says so. The stage is read from the filled nodes.
 */
export function trackAge(track: Track): string {
  if (track.paused) return ''
  if (track.days > 0) return `${String(track.days)}d`
  if (track.days === 0) return 'Today'
  return `in ${String(-track.days)}d`
}

/** Plain-language summary of the whole track, for the group's accessible name. */
export function trackSummary(track: Track): string {
  return `Reminders: ${trackText(track)}`
}

/** "R2 in 3d · 7d overdue". The age is appended once the bill is past due. */
export function trackText(track: Track): string {
  const { text, age } = track.label
  return track.days > 0 && !track.paused && age ? `${text} · ${age}` : text
}
