import { zodResolver } from '@hookform/resolvers/zod'
import { useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/cn'
import { addDays, formatDate } from '@/lib/format'

import { pauseFormSchema, type PauseFormValues } from '../model/pause'

const QUICK = [
  { days: 7, label: '1 week' },
  { days: 14, label: '2 weeks' },
  { days: 30, label: '30 days' },
] as const

interface PauseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** "Pause reminders for Sharma Traders" */
  title: string
  description: string
  today: string
  onSubmit: (values: PauseFormValues) => void
}

/** Both fields optional: no date means paused until someone resumes by hand. */
export function PauseDialog({
  open,
  onOpenChange,
  title,
  description,
  today,
  onSubmit,
}: PauseDialogProps) {
  // A new form per opening (clean fields), kept mounted while the dialog animates out.
  const [session, setSession] = useState(0)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setSession((s) => s + 1)
  }
  const opener = useRef<HTMLElement | null>(null)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onOpenAutoFocus={() => {
          const el = document.activeElement
          opener.current = el instanceof HTMLElement ? el : null
        }}
        onCloseAutoFocus={(e) => {
          // Bulk actions remove their own button; fall back to the ledger's current row.
          if (opener.current?.isConnected) return
          const row = document.querySelector<HTMLElement>('[data-row-key][tabindex="0"]')
          if (row) {
            e.preventDefault()
            row.focus({ preventScroll: true })
          }
        }}
      >
        <PauseForm
          key={session}
          title={title}
          description={description}
          today={today}
          onCancel={() => {
            onOpenChange(false)
          }}
          onSubmit={onSubmit}
        />
      </DialogContent>
    </Dialog>
  )
}

function PauseForm({
  title,
  description,
  today,
  onCancel,
  onSubmit,
}: Omit<PauseDialogProps, 'open' | 'onOpenChange'> & { onCancel: () => void }) {
  const form = useForm<PauseFormValues>({
    resolver: zodResolver(pauseFormSchema(today)),
    defaultValues: { until: '', reason: '' },
  })
  const until = useWatch({ control: form.control, name: 'until' })
  const { errors } = form.formState

  return (
    <form
      noValidate
      className="contents"
      onSubmit={(e) => {
        void form.handleSubmit(onSubmit)(e)
      }}
    >
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <DialogBody className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Field
            label="Resume on"
            optional
            error={errors.until?.message}
            description={
              until
                ? `Reminders restart on ${formatDate(until)}.`
                : 'Leave empty to pause until you resume by hand.'
            }
          >
            <Input
              type="date"
              min={addDays(today, 1)}
              className="w-48"
              {...form.register('until')}
            />
          </Field>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Quick resume dates">
            {QUICK.map((q) => {
              const date = addDays(today, q.days)
              return (
                <Button
                  key={q.days}
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-pressed={until === date}
                  className={cn('h-7 px-2 text-xs', until === date && 'bg-sunken text-ink')}
                  onClick={() => {
                    form.setValue('until', until === date ? '' : date, { shouldValidate: true })
                  }}
                >
                  {q.label}
                </Button>
              )
            })}
          </div>
        </div>
        <Field
          label="Reason"
          optional
          error={errors.reason?.message}
          description="Only your team sees this."
        >
          <Textarea
            rows={3}
            placeholder="Promised to pay after the 15th"
            {...form.register('reason')}
          />
        </Field>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary">
          Pause reminders
        </Button>
      </DialogFooter>
    </form>
  )
}
