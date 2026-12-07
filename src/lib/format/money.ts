const inrFull = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const inrWhole = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

/** ₹1,23,456.00 */
export function formatINR(amount: number, opts: { whole?: boolean } = {}): string {
  return (opts.whole ? inrWhole : inrFull).format(amount)
}

const UNITS = [
  { value: 1e7, suffix: 'Cr' },
  { value: 1e5, suffix: 'L' },
  { value: 1e3, suffix: 'K' },
] as const

/** ₹1.2L / ₹3.4Cr / ₹12.5K: Indian numbering units for summary cards. */
export function formatINRCompact(amount: number, digits = 1): string {
  const sign = amount < 0 ? '−' : ''
  const abs = Math.abs(amount)
  for (const unit of UNITS) {
    if (abs >= unit.value) {
      const scaled = abs / unit.value
      const text = scaled.toFixed(scaled >= 100 ? 0 : digits).replace(/\.0+$/, '')
      return `${sign}₹${text}${unit.suffix}`
    }
  }
  return `${sign}${inrWhole.format(abs)}`
}

/** Splits a formatted amount so the paise can be visually de-emphasised. */
export function splitINR(amount: number): { whole: string; paise: string } {
  const formatted = inrFull.format(amount)
  const idx = formatted.lastIndexOf('.')
  return idx === -1
    ? { whole: formatted, paise: '' }
    : { whole: formatted.slice(0, idx), paise: formatted.slice(idx) }
}
