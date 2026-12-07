export const ORG_TIMEZONE = 'Asia/Kolkata'

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/
const DAY_MS = 86_400_000

export type DateInput = string | Date

/** Date-only strings (YYYY-MM-DD) are calendar dates and must never shift with timezones. */
function toDate(input: DateInput): { date: Date; dateOnly: boolean } {
  if (input instanceof Date) return { date: input, dateOnly: false }
  if (DATE_ONLY.test(input)) return { date: new Date(`${input}T00:00:00Z`), dateOnly: true }
  return { date: new Date(input), dateOnly: false }
}

// Fixed 3-letter months: ICU's en-GB "short" month is "Sept", which breaks column alignment.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const partsFmt = (timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'numeric', year: 'numeric', timeZone })

const partsIST = partsFmt(ORG_TIMEZONE)
const partsUTC = partsFmt('UTC')

function formatDayMonthYear(date: Date, fmt: Intl.DateTimeFormat): string {
  const parts = fmt.formatToParts(date)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? ''
  return `${get('day')} ${MONTHS[Number(get('month')) - 1] ?? ''} ${get('year')}`
}

const timeFmt = new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZone: ORG_TIMEZONE,
})

/** 07 Dec 2026 */
export function formatDate(input: DateInput): string {
  const { date, dateOnly } = toDate(input)
  return formatDayMonthYear(date, dateOnly ? partsUTC : partsIST)
}

/** 10:05 am (IST) */
export function formatTime(input: DateInput): string {
  return timeFmt.format(toDate(input).date).toLowerCase()
}

/** 07 Dec 2026, 10:05 am IST */
export function formatDateTime(input: DateInput): string {
  return `${formatDate(input)}, ${formatTime(input)} IST`
}

/** Today's calendar date in the org timezone, as YYYY-MM-DD. */
export function todayInOrg(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: ORG_TIMEZONE,
  }).format(now)
}

/** Calendar arithmetic on YYYY-MM-DD strings (timezone-free). */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** "15 Dec": short day-month for dense UI. */
export function formatDayMonth(input: DateInput): string {
  return formatDate(input).slice(0, 6)
}

/** Whole calendar days from `from` to `to`. Positive when `to` is later. */
export function daysBetween(from: string, to: string): number {
  return Math.round((toDate(to).date.getTime() - toDate(from).date.getTime()) / DAY_MS)
}

/** Days past the due date in the org timezone. Negative means not yet due. */
export function daysOverdue(dueDate: string, now: Date = new Date()): number {
  return daysBetween(dueDate, todayInOrg(now))
}

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto', style: 'long' })

/** "12 min ago", "in 3 days", "yesterday". */
export function formatRelative(input: DateInput, now: Date = new Date()): string {
  const { date, dateOnly } = toDate(input)
  if (dateOnly && typeof input === 'string') {
    const days = daysBetween(todayInOrg(now), input)
    return Math.abs(days) < 7 ? rtf.format(days, 'day') : formatDate(input)
  }
  const diffSec = Math.round((date.getTime() - now.getTime()) / 1000)
  const abs = Math.abs(diffSec)
  if (abs < 45) return 'just now'
  if (abs < 3600) {
    const m = Math.round(diffSec / 60)
    return m < 0 ? `${String(-m)} min ago` : `in ${String(m)} min`
  }
  if (abs < 86_400) return rtf.format(Math.round(diffSec / 3600), 'hour')
  if (abs < 7 * 86_400) return rtf.format(Math.round(diffSec / 86_400), 'day')
  return formatDate(date)
}
