import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { createPortal } from 'react-dom'

import { cn } from '@/lib/cn'

import { LedgerSearch } from './LedgerToolbar'

/**
 * The page header, condensed: once the KPI band scrolls away a 52px frosted bar slides in
 * (180ms, fade and a 4px drop) with the title, a one-line summary that toggles the
 * attention filter, search and Sync now. The table's column headers pin beneath it.
 * md and up only. Rendered into <main>, outside the push-back layer, so the sheet's
 * scale doesn't move it.
 */
export function CondensedBar({
  visible,
  title,
  summary,
  summaryPressed,
  summaryLabel,
  onSummaryClick,
  query,
  onQueryChange,
  sync,
}: {
  visible: boolean
  title: string
  summary: string
  summaryPressed: boolean
  summaryLabel: string
  onSummaryClick: () => void
  query: string
  onQueryChange: (q: string) => void
  sync: React.ReactNode
}) {
  const reduce = useReducedMotion()
  const host = document.getElementById('main')
  if (!host) return null

  return createPortal(
    <AnimatePresence>
      {visible && (
        <motion.div
          key="bar"
          role="region"
          aria-label={`${title}, condensed header`}
          initial={reduce ? false : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -4 }}
          transition={{ duration: reduce ? 0 : 0.18, ease: [0.2, 0, 0, 1] }}
          className={cn(
            'frosted fixed top-0 right-0 left-(--shell-sidebar) z-20 hidden md:block',
            'h-(--condensed-bar-height) border-b border-border',
          )}
        >
          <div className="flex h-full max-w-(--container-wide) items-center gap-4 pr-6 pl-8 lg:pr-8 lg:pl-10 xl:pr-10 xl:pl-14">
            <span className="shrink-0 text-bar font-medium text-ink">{title}</span>
            <button
              type="button"
              aria-pressed={summaryPressed}
              aria-label={summaryLabel}
              onClick={onSummaryClick}
              className={cn(
                'figures shrink-0 rounded-xs px-1.5 py-0.5 text-xs text-ink-muted',
                'transition-fast transition-colors hover:bg-hover hover:text-ink',
                'focus-visible:outline-2 focus-visible:outline-focus',
                summaryPressed && 'bg-accent-subtle text-ink hover:bg-accent-subtle',
              )}
            >
              {summary}
            </button>
            <div className="ml-auto flex items-center gap-4">
              <LedgerSearch
                query={query}
                onQueryChange={onQueryChange}
                shortcut
                size="sm"
                className="w-48 lg:w-64"
              />
              {sync}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    host,
  )
}
