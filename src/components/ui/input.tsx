import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'

import { cn } from '@/lib/cn'

export const inputBase = [
  'w-full min-w-0 rounded-sm border border-border-strong bg-surface text-sm text-ink shadow-xs',
  'transition-[border-color,box-shadow] transition-fast placeholder:text-ink-muted',
  'hover:border-ink-faint',
  'focus-visible:border-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-accent/15',
  'aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/15',
  'disabled:cursor-not-allowed disabled:border-border disabled:bg-sunken disabled:text-ink-faint disabled:shadow-none',
  'read-only:bg-sunken',
]

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Decorative icon on the leading edge (e.g. Search). */
  leading?: ReactNode
  /** Trailing adornment, e.g. a keyboard hint or unit. */
  trailing?: ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, leading, trailing, type = 'text', ...props }, ref) => {
    const input = (
      <input
        ref={ref}
        type={type}
        className={cn(
          inputBase,
          'h-(--control-height) px-3',
          leading != null && 'pl-9',
          trailing != null && 'pr-12',
          className,
        )}
        {...props}
      />
    )
    if (leading == null && trailing == null) return input
    return (
      <div className="relative w-full">
        {leading != null && (
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-ink-muted [&_svg]:size-4">
            {leading}
          </span>
        )}
        {input}
        {trailing != null && (
          <span className="absolute inset-y-0 right-2 flex items-center text-ink-muted">
            {trailing}
          </span>
        )}
      </div>
    )
  },
)
Input.displayName = 'Input'
