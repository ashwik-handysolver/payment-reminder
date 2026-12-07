/** Overdue buckets, used identically by bill filters, badges and the overview chart. */
export const AGEING_BUCKETS = [
  'not_due',
  'due_today',
  'overdue_1_9',
  'overdue_10_24',
  'overdue_25_plus',
] as const
export type AgeingBucket = (typeof AGEING_BUCKETS)[number]

export const AGEING_LABEL: Record<AgeingBucket, string> = {
  not_due: 'Not due',
  due_today: 'Due today',
  overdue_1_9: '1–9 days',
  overdue_10_24: '10–24 days',
  overdue_25_plus: '25+ days',
}

export function ageingBucket(daysOverdue: number): AgeingBucket {
  if (daysOverdue < 0) return 'not_due'
  if (daysOverdue === 0) return 'due_today'
  if (daysOverdue <= 9) return 'overdue_1_9'
  if (daysOverdue <= 24) return 'overdue_10_24'
  return 'overdue_25_plus'
}

/** Severity tone per bucket: neutral → amber → orange → burnt sienna → oxblood. */
export const AGEING_TONE = {
  not_due: 'neutral',
  due_today: 'due',
  overdue_1_9: 'overdue',
  overdue_10_24: 'late',
  overdue_25_plus: 'critical',
} as const satisfies Record<AgeingBucket, string>
