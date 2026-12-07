import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

/**
 * Two-column section: a sticky title and description on the left (3/12), content on
 * the right (9/12). Sections are separated by one full-width hairline; 48px either
 * side of it gives a 96px rhythm between sections.
 */
export function Section({
  id,
  title,
  description,
  children,
  wide = false,
}: {
  id: string
  title: string
  description?: string
  children: ReactNode
  /** Full-width content under the title (the ledger needs every pixel). */
  wide?: boolean
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t border-border">
      <div
        className={cn(
          'mx-auto grid max-w-content gap-8 px-6 py-12 md:px-10 lg:px-12',
          !wide && 'xl:grid-cols-12 xl:gap-12',
        )}
      >
        <header className={cn(!wide && 'xl:col-span-3')}>
          <div className={cn(!wide && 'xl:sticky xl:top-12')}>
            <h2 id={`${id}-title`} className="text-xl font-medium text-ink">
              {title}
            </h2>
            {description && (
              <p className="mt-2 max-w-prose text-sm text-pretty text-ink-muted">{description}</p>
            )}
          </div>
        </header>
        <div className={cn('flex min-w-0 flex-col gap-12', !wide && 'xl:col-span-9')}>
          {children}
        </div>
      </div>
    </section>
  )
}

/** A sub-group: micro-label eyebrow on the canvas, content directly below. No frame. */
export function Group({
  label,
  children,
  className,
  bodyClassName,
}: {
  label: string
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <figure className={cn('flex min-w-0 flex-col gap-4', className)}>
      <figcaption className="micro-label">{label}</figcaption>
      <div className={cn('flex flex-wrap items-center gap-3', bodyClassName)}>{children}</div>
    </figure>
  )
}

/** Specimen rows separated by hairlines that run the full content width. */
export function Rows({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('divide-y divide-border border-y border-border', className)}>{children}</div>
  )
}
