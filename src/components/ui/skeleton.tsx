import type { HTMLAttributes } from 'react'

import { cn } from '@/lib/cn'

/** Shape-matched placeholder. Use widths that mirror real content to avoid layout shift. */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn('skeleton-shimmer rounded-xs', className)} {...props} />
}
