import { useState, type ReactNode } from 'react'

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'

interface ConfirmDialogProps {
  title: string
  /** Say exactly what will happen and whether it can be undone. */
  description: ReactNode
  /** Verb + object, e.g. "Pause 12 bills". Never just "OK". */
  confirmLabel: string
  cancelLabel?: string
  tone?: 'primary' | 'danger'
  /** May return a promise; the dialog shows a busy state and closes when it resolves. */
  onConfirm: () => void | Promise<void>
  /** Uncontrolled usage: the element that opens the dialog. */
  trigger?: ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children?: ReactNode
}

export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'primary',
  onConfirm,
  trigger,
  open: openProp,
  onOpenChange,
  children,
}: ConfirmDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const open = openProp ?? internalOpen
  const setOpen = (next: boolean) => {
    if (busy) return
    setInternalOpen(next)
    onOpenChange?.(next)
  }

  const handleConfirm = async () => {
    setBusy(true)
    try {
      await onConfirm()
      setInternalOpen(false)
      onOpenChange?.(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      {trigger && <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>}
      <AlertDialogContent>
        <div className="flex flex-col gap-2 px-6 pt-6">
          <AlertDialogTitle className="text-lg font-medium text-ink">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-sm text-ink-muted">
            {description}
          </AlertDialogDescription>
        </div>
        {children && <div className="px-6 pt-4">{children}</div>}
        <div className="mt-6 flex flex-col-reverse gap-2 border-t border-border px-6 py-4 sm:flex-row sm:justify-end">
          <AlertDialogCancel asChild>
            <Button variant="ghost" disabled={busy}>
              {cancelLabel}
            </Button>
          </AlertDialogCancel>
          {/* Not AlertDialogAction: we keep the dialog open until async work finishes. */}
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            loading={busy}
            onClick={() => void handleConfirm()}
          >
            {confirmLabel}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
