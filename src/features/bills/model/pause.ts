import { z } from 'zod'

import type { Ledger, Pause } from '../types'

/** What a pause or resume applies to: some bills, or a whole customer. */
export type PauseTarget = { kind: 'bills'; ids: string[] } | { kind: 'party'; id: string }

/** The pause form. Both fields optional (business rule). */
export function pauseFormSchema(today: string) {
  return z.object({
    until: z
      .string()
      .trim()
      .refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Enter a date like 15/12/2026.')
      .refine((v) => v === '' || v > today, 'Pick a date after today.'),
    reason: z.string().trim().max(200, 'Keep the reason under 200 characters.'),
  })
}
export type PauseFormValues = z.infer<ReturnType<typeof pauseFormSchema>>

export function toPause(values: PauseFormValues, now: Date = new Date()): Pause {
  return {
    until: values.until || null,
    reason: values.reason || null,
    since: now.toISOString(),
  }
}

export interface PauseChange {
  target: PauseTarget
  pause: Pause | null
}

/**
 * The changes that put `target` back the way it is now. Applied after a pause or resume,
 * they are the Undo. Bills that shared a pause are restored together.
 */
export function pauseSnapshot(ledger: Ledger, target: PauseTarget): PauseChange[] {
  const changes: PauseChange[] = []
  const billIds =
    target.kind === 'bills'
      ? new Set(target.ids)
      : new Set(ledger.bills.filter((b) => b.partyId === target.id).map((b) => b.id))
  if (target.kind === 'party') {
    const party = ledger.parties.find((p) => p.id === target.id)
    changes.push({ target, pause: party?.paused ?? null })
  }
  const byPause = new Map<string, { pause: Pause | null; ids: string[] }>()
  for (const bill of ledger.bills) {
    if (!billIds.has(bill.id)) continue
    const key = bill.paused ? JSON.stringify(bill.paused) : ''
    const group = byPause.get(key)
    if (group) group.ids.push(bill.id)
    else byPause.set(key, { pause: bill.paused, ids: [bill.id] })
  }
  for (const { pause, ids } of byPause.values()) {
    // A party-level change only touches bill pauses when resuming; skip unpaused bills then.
    if (target.kind === 'party' && !pause) continue
    changes.push({ target: { kind: 'bills', ids }, pause })
  }
  return changes
}

/** Pure: returns a new ledger with the pause set (or cleared when `pause` is null). */
export function applyPause(ledger: Ledger, target: PauseTarget, pause: Pause | null): Ledger {
  if (target.kind === 'party') {
    return {
      ...ledger,
      parties: ledger.parties.map((p) => (p.id === target.id ? { ...p, paused: pause } : p)),
      // Resuming a customer also clears pauses set on its individual bills.
      bills: pause
        ? ledger.bills
        : ledger.bills.map((b) => (b.partyId === target.id ? { ...b, paused: null } : b)),
    }
  }
  const ids = new Set(target.ids)
  return {
    ...ledger,
    bills: ledger.bills.map((b) => (ids.has(b.id) ? { ...b, paused: pause } : b)),
  }
}
