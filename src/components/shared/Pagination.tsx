import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'

/**
 * "1–50 of 132 parties" with previous/next. For lists that page outside TanStack Table
 * (DataTable has its own footer). Hidden controls when everything fits on one page.
 */
export function Pagination({
  page,
  pageCount,
  from,
  to,
  total,
  noun,
  onPageChange,
  extra,
  className,
}: {
  /** 0-based. */
  page: number
  pageCount: number
  from: number
  to: number
  total: number
  noun: string
  onPageChange: (page: number) => void
  /** Trailing summary after the range, e.g. "· ₹1.6Cr outstanding". */
  extra?: ReactNode
  className?: string
}) {
  return (
    <nav
      aria-label="Pages"
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 py-3 text-xs text-ink-muted',
        className,
      )}
    >
      <p aria-live="polite" className="figures">
        {pageCount > 1 ? (
          <>
            <span className="text-ink">
              {from.toLocaleString('en-IN')}–{to.toLocaleString('en-IN')}
            </span>{' '}
            of {total.toLocaleString('en-IN')} {noun}
          </>
        ) : (
          <>
            {total.toLocaleString('en-IN')} {noun}
          </>
        )}
        {extra}
      </p>
      {pageCount > 1 && (
        <div className="flex items-center gap-1">
          <span className="figures mr-2">
            Page {page + 1} of {pageCount}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Previous page"
            disabled={page === 0}
            onClick={() => {
              onPageChange(page - 1)
            }}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Next page"
            disabled={page >= pageCount - 1}
            onClick={() => {
              onPageChange(page + 1)
            }}
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
      )}
    </nav>
  )
}
