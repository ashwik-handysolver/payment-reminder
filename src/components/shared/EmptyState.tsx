import { CloudOff, type LucideIcon, SearchX } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'

interface EmptyStateProps {
  icon?: LucideIcon
  /** Serif headline. Keep it short: it is set at 28px. */
  title: string
  /** One line: why it's empty or what happened. */
  description?: ReactNode
  /** Exactly one next step (Hick's law). */
  action?: ReactNode
  tone?: 'default' | 'error'
  /** Less vertical padding, for tables and sheets. */
  compact?: boolean
  className?: string
}

/**
 * No card, no icon tile: a muted 20px icon, a serif headline, one line, one action,
 * centred in the space the content would have filled. Errors only colour the icon stroke.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  tone = 'default',
  compact = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'px-6 py-12' : 'px-6 py-20',
        className,
      )}
    >
      {Icon && (
        <Icon
          aria-hidden
          strokeWidth={1.5}
          className={cn('mb-4 size-5', tone === 'error' ? 'text-danger' : 'text-ink-muted')}
        />
      )}
      <p className="display-sm text-2xl text-ink">{title}</p>
      {description && (
        <p className="mt-2 max-w-sm text-sm text-pretty text-ink-muted">{description}</p>
      )}
      {action && <div className="mt-6 flex items-center justify-center">{action}</div>}
    </div>
  )
}

/** Error variant with a retry action. */
export function ErrorState({
  title = 'Something went wrong',
  description = 'We couldn’t load this. Check your connection and try again.',
  onRetry,
  retrying,
  compact,
  className,
}: {
  title?: string
  description?: ReactNode
  onRetry?: () => void
  retrying?: boolean
  compact?: boolean
  className?: string
}) {
  return (
    <EmptyState
      tone="error"
      icon={CloudOff}
      title={title}
      description={description}
      compact={compact}
      className={className}
      action={
        onRetry && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onRetry}
            loading={retrying}
            loadingText="Retrying…"
          >
            Try again
          </Button>
        )
      }
    />
  )
}

/** Filtered-to-nothing variant: the next action is always "clear filters". */
export function FilteredEmptyState({
  onClear,
  compact = true,
  noun = 'results',
}: {
  onClear?: () => void
  compact?: boolean
  noun?: string
}) {
  return (
    <EmptyState
      compact={compact}
      icon={SearchX}
      title={`No ${noun} match`}
      description="Try another search, or clear the filters."
      action={
        onClear && (
          <Button variant="secondary" size="sm" onClick={onClear}>
            Clear filters
          </Button>
        )
      }
    />
  )
}
