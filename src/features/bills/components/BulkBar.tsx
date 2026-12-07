import { AnimatePresence, motion } from 'framer-motion'
import { PauseCircle, Play, X } from 'lucide-react'
import { createPortal } from 'react-dom'

import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { transition } from '@/lib/motion'

interface BulkBarProps {
  count: number
  /** Selected bills that carry their own pause (customer pauses are resumed per customer). */
  resumable: number
  onPause: () => void
  onResume: () => void
  onClear: () => void
}

/** Floats bottom-centre while bills are selected. Esc clears. */
export function BulkBar({ count, resumable, onPause, onResume, onClear }: BulkBarProps) {
  // Portalled: the page wrapper is transformed during the sheet push-back, which would
  // otherwise re-anchor this fixed bar to the page instead of the viewport.
  return createPortal(
    <AnimatePresence>
      {count > 0 && (
        <motion.div
          role="toolbar"
          aria-label="Bulk actions"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0, transition }}
          exit={{ opacity: 0, y: 8, transition: { ...transition, duration: 0.15 } }}
          className="frosted fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-md border border-border py-1.5 pr-1.5 pl-4 shadow-lg"
        >
          <span className="figures pr-2 text-sm font-medium text-accent" aria-live="polite">
            {count} selected
          </span>
          <span aria-hidden className="h-5 w-px bg-border" />
          <Button size="sm" variant="ghost" className="text-ink" onClick={onPause}>
            <PauseCircle aria-hidden />
            Pause reminders
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-ink"
            onClick={onResume}
            disabled={resumable === 0}
            title={resumable === 0 ? 'None of the selected bills are paused' : undefined}
          >
            <Play aria-hidden />
            Resume
          </Button>
          <span aria-hidden className="h-5 w-px bg-border" />
          <Button size="sm" variant="ghost" onClick={onClear} aria-label="Clear selection">
            <X aria-hidden />
            Clear
            <Kbd aria-hidden className="ml-1 hidden sm:inline-flex">
              Esc
            </Kbd>
          </Button>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
