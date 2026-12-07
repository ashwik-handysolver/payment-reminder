import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import { Slot } from 'radix-ui'
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

import { cn } from '@/lib/cn'

/*
 * Hover and press styles are scoped to `not-disabled:` so a disabled button never reacts.
 * Disabled = the same button at 45% opacity (fill and label together) with a not-allowed
 * cursor, so it can't be mistaken for a secondary button.
 */
export const buttonVariants = cva(
  [
    'relative inline-flex shrink-0 items-center justify-center gap-2 font-medium whitespace-nowrap select-none',
    'transition-fast rounded-sm transition-[background-color,border-color,color,box-shadow,transform,opacity]',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
    'not-disabled:active:translate-y-px aria-busy:pointer-events-none',
    'disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none',
    '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  ],
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-primary-fg shadow-xs not-disabled:hover:bg-primary-hover not-disabled:active:bg-primary-active',
        secondary:
          'border border-border-strong bg-surface text-ink shadow-xs not-disabled:hover:bg-hover',
        ghost: 'text-ink-muted not-disabled:hover:bg-sunken not-disabled:hover:text-ink',
        subtle: 'bg-forest-100 text-primary not-disabled:hover:bg-border',
        danger: 'bg-danger text-danger-fg shadow-xs not-disabled:hover:bg-danger-hover',
        link: 'h-auto px-0 text-accent underline-offset-4 not-disabled:hover:text-accent-hover not-disabled:hover:underline not-disabled:active:translate-y-0',
      },
      size: {
        sm: 'h-(--control-height-sm) px-3 text-sm',
        md: 'h-(--control-height) px-4 text-sm',
        lg: 'h-(--control-height-lg) px-5 text-base',
        icon: 'size-(--control-height)',
        'icon-sm': 'size-(--control-height-sm) [&_svg]:size-3.5',
      },
    },
    compoundVariants: [{ variant: 'link', className: 'h-auto px-0' }],
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
)

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean
  /** Busy state: spinner replaces the leading icon, label stays visible but dimmed. */
  loading?: boolean
  /** Label while loading, e.g. "Syncing…". Defaults to the normal label. */
  loadingText?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild = false, loading = false, loadingText, children, ...props },
    ref,
  ) => {
    const Comp = asChild ? Slot.Root : 'button'
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading && !asChild ? (
          // Both layers share one grid cell, so the button keeps the wider of the two widths.
          <span className="inline-grid">
            <span aria-hidden className="invisible inline-flex items-center gap-2 [grid-area:1/1]">
              {children}
            </span>
            <span className="inline-flex items-center justify-center gap-2 [grid-area:1/1]">
              <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />
              <span className="inline-flex items-center gap-2 opacity-70 [&_svg]:hidden">
                {loadingText ?? children}
              </span>
            </span>
          </span>
        ) : (
          children
        )}
      </Comp>
    )
  },
)
Button.displayName = 'Button'
