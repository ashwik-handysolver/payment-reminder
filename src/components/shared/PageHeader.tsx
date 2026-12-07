import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

interface PageHeaderProps {
  title: string
  /** One line: what this page is for. */
  description?: ReactNode
  /** Small context line above the title, e.g. "Collections". */
  eyebrow?: ReactNode
  /** Primary action goes last (rightmost, closest to the content it acts on). */
  actions?: ReactNode
  /** Meta row under the description, e.g. "Last synced 12 min ago". */
  meta?: ReactNode
  className?: string
}

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  meta,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        'flex flex-col gap-3 pb-4 md:flex-row md:items-end md:justify-between md:gap-8',
        className,
      )}
    >
      <div className="flex min-w-0 flex-col">
        {eyebrow && <div className="micro-label mb-2">{eyebrow}</div>}
        <h1 className="display text-page text-ink">{title}</h1>
        {description && <p className="mt-3 max-w-prose text-base text-ink-muted">{description}</p>}
        {meta && (
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
            {meta}
          </div>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}
