import { useRef, type ReactNode } from 'react'

import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'

import { ErrorState } from './EmptyState'

interface DetailSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  /** Short context under the title, e.g. party name + bill date. */
  description?: ReactNode
  /** Badges beside the title, e.g. status. */
  badges?: ReactNode
  footer?: ReactNode
  loading?: boolean
  error?: boolean
  onRetry?: () => void
  children?: ReactNode
}

/** Right-side detail panel. Keeps the list in context instead of navigating away. */
export function DetailSheet({
  open,
  onOpenChange,
  title,
  description,
  badges,
  footer,
  loading = false,
  error = false,
  onRetry,
  children,
}: DetailSheetProps) {
  // Controlled sheets have no Radix trigger, so remember who opened us (e.g. a table row)
  // and hand focus back on close. Keyboard users keep their place in the list.
  const returnFocus = useRef<HTMLElement | null>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        aria-busy={loading || undefined}
        ref={contentRef}
        tabIndex={-1}
        onOpenAutoFocus={(e) => {
          const el = document.activeElement
          returnFocus.current = el instanceof HTMLElement && el !== document.body ? el : null
          // Focus the panel, not the first button: a stray Enter must never trigger an action.
          e.preventDefault()
          contentRef.current?.focus({ preventScroll: true })
        }}
        onCloseAutoFocus={(e) => {
          const el = returnFocus.current
          if (el?.isConnected) {
            e.preventDefault()
            el.focus({ preventScroll: true })
          }
        }}
      >
        <SheetHeader>
          {loading ? (
            <>
              <SheetTitle className="sr-only">Loading</SheetTitle>
              <Skeleton className="h-6 w-48" />
              <Skeleton className="mt-1 h-4 w-32" />
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle>{title}</SheetTitle>
                {badges}
              </div>
              {description ? (
                <SheetDescription>{description}</SheetDescription>
              ) : (
                <SheetDescription className="sr-only">Details</SheetDescription>
              )}
            </>
          )}
        </SheetHeader>
        <SheetBody>
          {error ? (
            <ErrorState compact onRetry={onRetry} />
          ) : loading ? (
            <div className="flex flex-col gap-6" aria-hidden>
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex flex-col gap-2">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              ))}
            </div>
          ) : (
            children
          )}
        </SheetBody>
        {footer && !loading && !error && <SheetFooter>{footer}</SheetFooter>}
      </SheetContent>
    </Sheet>
  )
}

/** Label/value pair for sheet content. */
export function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] items-baseline gap-4 py-2">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="min-w-0 text-sm text-ink">{children}</dd>
    </div>
  )
}

export function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border-b border-border pb-5 not-first:pt-5 last:border-b-0">
      <h3 className="micro-label">{title}</h3>
      {children}
    </section>
  )
}
