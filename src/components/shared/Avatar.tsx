import { cn } from '@/lib/cn'

const TONES = [
  'bg-accent-subtle text-accent',
  'bg-info-bg text-info',
  'bg-success-bg text-success',
  'bg-sunken text-ink-muted',
] as const

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')

/** Initials badge for a party. Colour is stable per name. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return (
    <span
      aria-hidden
      className={cn(
        'inline-grid size-7 shrink-0 place-items-center rounded-full text-micro font-semibold',
        TONES[h % TONES.length],
        className,
      )}
    >
      {initials(name)}
    </span>
  )
}
