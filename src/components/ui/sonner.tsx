import { CheckCircle2, Info, Loader2, TriangleAlert, XCircle } from 'lucide-react'
import { Toaster as Sonner, type ToasterProps } from 'sonner'

/** Toasts: bottom-right, ink-on-surface, status shown by icon + colour. */
export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="bottom-right"
      gap={8}
      offset={24}
      visibleToasts={4}
      icons={{
        success: <CheckCircle2 className="size-4 text-success" aria-hidden />,
        error: <XCircle className="size-4 text-danger" aria-hidden />,
        warning: <TriangleAlert className="size-4 text-due" aria-hidden />,
        info: <Info className="size-4 text-info" aria-hidden />,
        loading: (
          <Loader2
            className="size-4 animate-spin text-ink-muted motion-reduce:animate-none"
            aria-hidden
          />
        ),
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex w-(--width) items-start gap-3 rounded-md border border-border bg-surface p-4 text-sm text-ink shadow-lg',
          title: 'font-medium leading-5',
          description: 'mt-0.5 text-ink-muted leading-5',
          icon: 'mt-0.5 shrink-0',
          content: 'flex-1 min-w-0',
          actionButton:
            'ml-auto h-7 shrink-0 self-center rounded-xs bg-sunken px-2.5 text-sm font-medium text-ink hover:bg-border focus-visible:outline-2 focus-visible:outline-focus',
          cancelButton:
            'h-7 shrink-0 self-center rounded-xs px-2.5 text-sm text-ink-muted hover:text-ink',
          closeButton: 'text-ink-muted',
        },
      }}
      {...props}
    />
  )
}
