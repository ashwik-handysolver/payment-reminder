import { AlertDialog as AlertPrimitive } from 'radix-ui'
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react'

import { cn } from '@/lib/cn'

export const AlertDialog = AlertPrimitive.Root
export const AlertDialogTrigger = AlertPrimitive.Trigger
export const AlertDialogTitle = AlertPrimitive.Title
export const AlertDialogDescription = AlertPrimitive.Description
export const AlertDialogAction = AlertPrimitive.Action
export const AlertDialogCancel = AlertPrimitive.Cancel

export const AlertDialogContent = forwardRef<
  ElementRef<typeof AlertPrimitive.Content>,
  ComponentPropsWithoutRef<typeof AlertPrimitive.Content>
>(({ className, ...props }, ref) => (
  <AlertPrimitive.Portal>
    <AlertPrimitive.Overlay className="anim-overlay fixed inset-0 z-50 bg-overlay" />
    <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center p-4">
      <AlertPrimitive.Content
        data-modal-surface=""
        ref={ref}
        className={cn(
          'anim-pop pointer-events-auto w-full max-w-md rounded-lg border border-border bg-surface shadow-lg outline-none',
          className,
        )}
        {...props}
      />
    </div>
  </AlertPrimitive.Portal>
))
AlertDialogContent.displayName = 'AlertDialogContent'
