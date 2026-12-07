import { X } from 'lucide-react'
import { Dialog as SheetPrimitive } from 'radix-ui'
import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ElementRef,
  type HTMLAttributes,
} from 'react'

import { cn } from '@/lib/cn'

import { keepOpenForToasts } from './outside'

export const Sheet = SheetPrimitive.Root
export const SheetTrigger = SheetPrimitive.Trigger
export const SheetClose = SheetPrimitive.Close

/** Right-side panel for detail views. Keeps the table in context behind a light overlay. */
export const SheetContent = forwardRef<
  ElementRef<typeof SheetPrimitive.Content>,
  ComponentPropsWithoutRef<typeof SheetPrimitive.Content>
>(({ className, children, onPointerDownOutside, onInteractOutside, ...props }, ref) => (
  <SheetPrimitive.Portal>
    <SheetPrimitive.Overlay className="anim-overlay fixed inset-0 z-50 bg-overlay-light" />
    <SheetPrimitive.Content
      data-modal-surface=""
      ref={ref}
      className={cn(
        'anim-sheet fixed inset-y-0 right-0 z-50 flex w-full max-w-(--sheet-width) flex-col',
        'border-l border-border bg-surface shadow-lg outline-none sm:inset-y-2 sm:right-2 sm:rounded-lg sm:border',
        className,
      )}
      onPointerDownOutside={keepOpenForToasts(onPointerDownOutside)}
      onInteractOutside={keepOpenForToasts(onInteractOutside)}
      {...props}
    >
      {children}
      <SheetPrimitive.Close
        className={cn(
          'absolute top-4 right-4 grid size-8 place-items-center rounded-sm text-ink-muted',
          'transition-fast transition-colors hover:bg-sunken hover:text-ink',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        )}
      >
        <X className="size-4" aria-hidden />
        <span className="sr-only">Close panel</span>
      </SheetPrimitive.Close>
    </SheetPrimitive.Content>
  </SheetPrimitive.Portal>
))
SheetContent.displayName = 'SheetContent'

export function SheetHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex flex-col gap-1 border-b border-border px-6 pt-5 pr-14 pb-4', className)}
      {...props}
    />
  )
}

export function SheetBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex-1 overflow-y-auto px-6 py-5', className)} {...props} />
}

export function SheetFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'flex items-center justify-end gap-2 border-t border-border px-6 py-4',
        className,
      )}
      {...props}
    />
  )
}

export const SheetTitle = forwardRef<
  ElementRef<typeof SheetPrimitive.Title>,
  ComponentPropsWithoutRef<typeof SheetPrimitive.Title>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Title
    ref={ref}
    className={cn('text-lg font-medium text-ink', className)}
    {...props}
  />
))
SheetTitle.displayName = 'SheetTitle'

export const SheetDescription = forwardRef<
  ElementRef<typeof SheetPrimitive.Description>,
  ComponentPropsWithoutRef<typeof SheetPrimitive.Description>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Description
    ref={ref}
    className={cn('text-sm text-ink-muted', className)}
    {...props}
  />
))
SheetDescription.displayName = 'SheetDescription'
