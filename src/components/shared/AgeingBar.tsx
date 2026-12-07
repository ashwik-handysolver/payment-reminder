import { useEffect, useRef, useState } from 'react'

import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/cn'
import { formatINR, formatINRCompact } from '@/lib/format'

export type AgeingTone = 'neutral' | 'due' | 'overdue' | 'late' | 'critical'

export interface AgeingSegment<Id extends string = string> {
  id: Id
  label: string
  amount: number
  count: number
  tone: AgeingTone
}

const SOLID: Record<AgeingTone, string> = {
  neutral: 'bg-neutral-solid',
  due: 'bg-due-solid',
  overdue: 'bg-overdue-solid',
  late: 'bg-late-solid',
  critical: 'bg-critical-solid',
}

const LEGEND_GAP = 24

/**
 * Where each legend should start: under its segment when there is room, otherwise
 * pushed right just enough to clear its neighbour, then pulled back from the right edge.
 * Returns null when the legends can't fit on one line (they wrap instead).
 */
function placeLegends(starts: number[], widths: number[], width: number): number[] | null {
  const total = widths.reduce((a, b) => a + b, 0) + LEGEND_GAP * (widths.length - 1)
  if (total > width) return null
  const xs: number[] = []
  widths.forEach((_, i) => {
    const prevEnd = i === 0 ? 0 : (xs[i - 1] ?? 0) + (widths[i - 1] ?? 0) + LEGEND_GAP
    xs.push(Math.max(starts[i] ?? 0, prevEnd))
  })
  for (let i = widths.length - 1; i >= 0; i--) {
    const w = widths[i] ?? 0
    const limit = i === widths.length - 1 ? width - w : (xs[i + 1] ?? width) - LEGEND_GAP - w
    xs[i] = Math.min(xs[i] ?? 0, limit)
  }
  return xs
}

interface AgeingBarProps<Id extends string> {
  segments: AgeingSegment<Id>[]
  /** The pressed bucket, or null when nothing filters. */
  selected: Id | null
  onSelectedChange: (id: Id | null) => void
  /** Accessible name for the filter group. */
  label?: string
  loading?: boolean
  className?: string
}

/**
 * A 12px stacked bar, segment widths proportional to amount, with legends aligned
 * underneath. Legends are the keyboard and screen-reader controls (aria-pressed);
 * segments are larger mouse targets for the same toggle.
 */
export function AgeingBar<Id extends string>({
  segments,
  selected,
  onSelectedChange,
  label = 'Filter by age',
  loading = false,
  className,
}: AgeingBarProps<Id>) {
  const [hovered, setHovered] = useState<Id | null>(null)
  const [offsets, setOffsets] = useState<number[] | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const segRefs = useRef(new Map<string, HTMLElement>())
  const legendRefs = useRef(new Map<string, HTMLElement>())

  const total = segments.reduce((sum, s) => sum + s.amount, 0)
  const layoutKey = segments.map((s) => `${s.id}:${String(s.amount)}:${String(s.count)}`).join('|')

  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap || loading) return
    const ids = layoutKey.split('|').map((k) => k.split(':')[0] ?? '')
    const measure = () => {
      const width = wrap.clientWidth
      // Measure relative to the bar itself (offsetLeft would be relative to the page).
      const origin = wrap.getBoundingClientRect().left
      const starts = ids.map((id) => {
        const seg = segRefs.current.get(id)
        return seg ? seg.getBoundingClientRect().left - origin : 0
      })
      const widths = ids.map((id) => legendRefs.current.get(id)?.offsetWidth ?? 0)
      const xs = placeLegends(starts, widths, width)
      // Store as left margins so the legends stay in normal flow (height stays natural).
      setOffsets(
        xs?.map((x, i) => (i === 0 ? x : x - ((xs[i - 1] ?? 0) + (widths[i - 1] ?? 0)))) ?? null,
      )
    }
    const ro = new ResizeObserver(measure)
    ro.observe(wrap)
    return () => {
      ro.disconnect()
    }
  }, [layoutKey, loading])

  if (loading) {
    return (
      <div className={cn('flex flex-col gap-4', className)} aria-busy>
        <Skeleton className="h-3 w-full rounded-xs" />
        <div className="flex gap-6">
          {segments.map((s) => (
            <Skeleton key={s.id} className="h-10 w-28" />
          ))}
        </div>
      </div>
    )
  }

  const toggle = (id: Id) => {
    onSelectedChange(selected === id ? null : id)
  }
  const emphasis = (id: Id) => {
    if (selected)
      return selected === id ? 'opacity-100' : hovered === id ? 'opacity-60' : 'opacity-30'
    if (hovered) return hovered === id ? 'opacity-100' : 'opacity-60'
    return 'opacity-100'
  }

  return (
    <div ref={wrapRef} className={cn('flex flex-col gap-3', className)}>
      {/* Bar: mouse targets 24px tall around a 12px track. */}
      <div
        className="flex h-6 items-center gap-0.5"
        onMouseLeave={() => {
          setHovered(null)
        }}
      >
        {total === 0 ? (
          <span className="h-3 w-full rounded-xs bg-sunken" />
        ) : (
          segments
            .filter((s) => s.amount > 0)
            .map((s, i, shown) => (
              <button
                key={s.id}
                type="button"
                tabIndex={-1}
                aria-hidden
                ref={(el) => {
                  if (el) segRefs.current.set(s.id, el)
                  else segRefs.current.delete(s.id)
                }}
                onClick={() => {
                  toggle(s.id)
                }}
                onMouseEnter={() => {
                  setHovered(s.id)
                }}
                className="group flex h-full min-w-1 cursor-pointer items-center"
                style={{ flex: `${String(s.amount)} 1 0` }}
              >
                <span
                  className={cn(
                    'transition-fast h-3 w-full transition-opacity',
                    SOLID[s.tone],
                    emphasis(s.id),
                    i === 0 && 'rounded-l-xs',
                    i === shown.length - 1 && 'rounded-r-xs',
                  )}
                />
              </button>
            ))
        )}
      </div>

      {/* Legends: the accessible toggles. */}
      <div
        role="group"
        aria-label={label}
        className={cn('flex', offsets ? 'flex-nowrap' : 'flex-wrap gap-x-6 gap-y-3')}
      >
        {segments.map((s, i) => {
          const isSelected = selected === s.id
          const marginLeft = offsets?.[i]
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${s.label}: ${formatINR(s.amount, { whole: true })}, ${String(s.count)} ${s.count === 1 ? 'bill' : 'bills'}`}
              ref={(el) => {
                if (el) legendRefs.current.set(s.id, el)
                else legendRefs.current.delete(s.id)
              }}
              onClick={() => {
                toggle(s.id)
              }}
              onMouseEnter={() => {
                setHovered(s.id)
              }}
              onMouseLeave={() => {
                setHovered(null)
              }}
              style={{ marginLeft }}
              className={cn(
                'group relative flex w-max shrink-0 cursor-pointer flex-col items-start gap-0.5 rounded-xs pb-2 text-left',
                'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus',
                // Selected (the active filter): a violet rule under the legend.
                'after:transition-fast after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:transition-colors',
                isSelected
                  ? 'after:bg-accent'
                  : 'after:bg-transparent hover:after:bg-border-strong',
              )}
            >
              <span className="flex items-center gap-2 text-xs text-ink-muted group-hover:text-ink">
                <span aria-hidden className={cn('size-2 rounded-full', SOLID[s.tone])} />
                <span className={cn(isSelected && 'text-ink')}>{s.label}</span>
              </span>
              <span className="flex items-baseline gap-1.5 pl-4">
                <span className="figures text-sm font-medium text-ink">
                  {formatINRCompact(s.amount)}
                </span>
                <span className="figures text-xs text-ink-muted">
                  {s.count} {s.count === 1 ? 'bill' : 'bills'}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
