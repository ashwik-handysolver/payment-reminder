import { zodResolver } from '@hookform/resolvers/zod'
import { PauseCircle, Pencil, Play } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { toast } from 'sonner'

import {
  DetailRow,
  DetailSection,
  DetailSheet,
  EmptyState,
  Money,
  Status,
} from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  contactFormSchema,
  type ContactFormValues,
  type PauseRequest,
  pauseLabel,
  toContactChange,
  useSetContact,
} from '@/features/bills'
import { cn } from '@/lib/cn'
import { formatDate, formatDayMonth, formatINR, formatPhone } from '@/lib/format'

import { type CustomerView, type HistoryEntry, reminderHistory } from '../model/customers'
import { SentMessages } from '@/features/reminders'

import { PauseState } from './PauseState'

const STATE_TEXT: Record<HistoryEntry['state'], string> = {
  delivered: 'Delivered',
  sent: 'Sent',
  failed: 'Failed',
  skipped: 'Skipped',
}
const STATE_TONE = {
  delivered: 'success',
  sent: 'info',
  failed: 'failed',
  skipped: 'neutral',
} as const
const CHANNEL = { whatsapp: 'WhatsApp', email: 'Email' } as const

function ContactForm({ customer, onDone }: { customer: CustomerView; onDone: () => void }) {
  const save = useSetContact()
  const { party } = customer
  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      phone: party.phone ? formatPhone(party.phone) : '',
      email: party.email ?? '',
      whatsappOptIn: party.whatsappOptIn,
    },
  })
  const { errors } = form.formState
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        void form.handleSubmit((values) => {
          save.mutate(toContactChange(party.id, values), {
            onSuccess: () => toast.success(`Contacts saved for ${party.name}`),
            onError: () => toast.error('Couldn’t save contacts. Nothing was changed.'),
          })
          onDone()
        })(e)
      }}
    >
      <Field label="Mobile" optional error={errors.phone?.message}>
        <Input
          inputMode="tel"
          autoComplete="off"
          placeholder="98765 43210"
          {...form.register('phone')}
        />
      </Field>
      <Field label="Email" optional error={errors.email?.message}>
        <Input
          type="email"
          autoComplete="off"
          placeholder="accounts@example.in"
          {...form.register('email')}
        />
      </Field>
      <Controller
        control={form.control}
        name="whatsappOptIn"
        render={({ field }) => (
          <Field
            label="WhatsApp opt-in"
            error={errors.whatsappOptIn?.message}
            description="Only send WhatsApp reminders to customers who agreed to receive them."
          >
            <Switch checked={field.value} onCheckedChange={field.onChange} />
          </Field>
        )}
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm">
          Save contacts
        </Button>
      </div>
    </form>
  )
}

/**
 * One customer: pause state up top (a customer pause overrides every bill), contacts
 * (editable in the prototype), open bills and the reminders sent so far.
 */
export function CustomerSheet({
  open,
  onOpenChange,
  customer,
  loading,
  notFound,
  onPause,
  onResume,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  customer: CustomerView | null
  loading: boolean
  notFound: boolean
  onPause: (r: PauseRequest) => void
  onResume: (r: PauseRequest) => void
}) {
  const [editing, setEditing] = useState(false)
  const [openMessage, setOpenMessage] = useState<string | null>(null)
  const [shownId, setShownId] = useState(customer?.party.id)
  if (customer?.party.id !== shownId) {
    setShownId(customer?.party.id)
    setEditing(false)
  }

  if (notFound || !customer) {
    return (
      <DetailSheet open={open} onOpenChange={onOpenChange} title="Customer" loading={loading}>
        {notFound && (
          <EmptyState
            compact
            title="Customer not found"
            description="They may have been removed in Tally since the link was shared."
          />
        )}
      </DetailSheet>
    )
  }

  const c = customer
  const { party } = c
  const request: PauseRequest = { target: { kind: 'party', id: party.id }, subject: party.name }
  const history = reminderHistory(c)

  return (
    <DetailSheet
      open={open}
      onOpenChange={onOpenChange}
      title={party.name}
      description={
        <span className="figures">
          {c.openCount
            ? `${String(c.openCount)} open ${c.openCount === 1 ? 'bill' : 'bills'}`
            : 'No open bills'}
        </span>
      }
      badges={<PauseState customer={c} />}
      footer={
        party.paused ? (
          <Button
            variant="secondary"
            onClick={() => {
              onResume(request)
            }}
          >
            <Play aria-hidden />
            Resume customer
          </Button>
        ) : (
          <Button
            variant="secondary"
            onClick={() => {
              onPause(request)
            }}
          >
            <PauseCircle aria-hidden />
            Pause customer…
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-1 pb-5">
        <span className="micro-label">Outstanding</span>
        <Money amount={c.total} className="text-figure font-medium text-ink" />
      </div>

      {party.paused && (
        <div className="mb-5 flex flex-col gap-0.5 border-l-2 border-paused-solid py-1 pl-3 text-sm">
          <p className="font-medium text-paused">{pauseLabel(party.paused)} for every bill</p>
          <p className="text-xs text-ink-muted">
            Overrides each bill’s own setting
            {c.billPauses > 0 &&
              ` (${String(c.billPauses)} ${c.billPauses === 1 ? 'bill has' : 'bills have'} its own pause, kept for after)`}
            . Paused on <span className="figures">{formatDate(party.paused.since)}</span>
            {party.paused.reason && <> · “{party.paused.reason}”</>}
          </p>
        </div>
      )}

      <div className="flex flex-col">
        <DetailSection title="Contacts">
          {editing ? (
            <ContactForm
              customer={c}
              onDone={() => {
                setEditing(false)
              }}
            />
          ) : (
            <>
              <dl>
                <DetailRow label="Mobile">
                  {party.phone ? (
                    <span className="figures">{formatPhone(party.phone)}</span>
                  ) : (
                    <span className="text-ink-muted">Not on file</span>
                  )}
                </DetailRow>
                <DetailRow label="WhatsApp">
                  {party.whatsappOptIn ? (
                    'Opted in'
                  ) : (
                    <span className="text-ink-muted">Not opted in</span>
                  )}
                </DetailRow>
                <DetailRow label="Email">
                  {party.email ?? <span className="text-ink-muted">Not on file</span>}
                </DetailRow>
              </dl>
              {c.missingContact && (
                <p className="text-xs text-ink-muted">
                  <Status tone="missing">Missing contact</Status> No reminders can go out until a
                  mobile or email is added.
                </p>
              )}
              <div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="-ml-2"
                  onClick={() => {
                    setEditing(true)
                  }}
                >
                  <Pencil aria-hidden />
                  Edit contacts
                </Button>
              </div>
            </>
          )}
        </DetailSection>

        <DetailSection title="Open bills">
          {c.bills.length === 0 ? (
            <p className="text-sm text-ink-muted">Nothing outstanding.</p>
          ) : (
            <ul className="-mx-2 flex flex-col">
              {c.bills.map((v) => (
                <li key={v.bill.id}>
                  <Link
                    to={`/bills?bill=${encodeURIComponent(v.bill.id)}`}
                    className={cn(
                      'grid grid-cols-[1fr_auto] items-baseline gap-x-4 rounded-xs px-2 py-1.5',
                      'transition-fast transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus',
                    )}
                  >
                    <span className="flex min-w-0 items-baseline gap-3">
                      <span className="mono truncate text-sm text-ink">{v.bill.billNo}</span>
                      <span className="figures shrink-0 text-xs text-ink-muted">
                        {v.days > 0
                          ? `${String(v.days)}d overdue`
                          : `Due ${formatDayMonth(v.bill.dueDate)}`}
                        {v.bill.paused && ' · paused'}
                        {!v.bill.paused && party.paused && ' · held by customer pause'}
                      </span>
                    </span>
                    <span className="figures text-sm text-ink">
                      {formatINR(v.bill.amount, { whole: true })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </DetailSection>

        <DetailSection title="Reminder history">
          {history.length === 0 ? (
            <p className="text-sm text-ink-muted">No reminders sent yet.</p>
          ) : (
            <ol className="flex flex-col">
              {history.map((h) => {
                const channels = h.outcome.deliveries.map((d) => CHANNEL[d.channel]).join(' + ')
                const error = h.outcome.deliveries.find((d) => d.error)?.error
                const hasMessage = h.outcome.deliveries.length > 0
                const expanded = openMessage === h.key
                return (
                  <li key={h.key} className="flex flex-col">
                    <button
                      type="button"
                      disabled={!hasMessage}
                      aria-expanded={hasMessage ? expanded : undefined}
                      title={hasMessage ? 'Show the message sent' : undefined}
                      onClick={() => {
                        setOpenMessage(expanded ? null : h.key)
                      }}
                      className="-mx-2 grid grid-cols-[4.5rem_1fr_auto] items-baseline gap-x-3 rounded-xs px-2 py-1.5 text-left text-sm enabled:hover:bg-hover"
                    >
                      <span className="figures text-xs text-ink-muted">{formatDayMonth(h.at)}</span>
                      <span className="min-w-0">
                        <span className="text-ink">R{h.stage}</span>{' '}
                        <span className="mono text-xs text-ink-muted">{h.billNo}</span>
                        {channels && <span className="text-xs text-ink-muted"> · {channels}</span>}
                        {error && <span className="block text-xs text-failed">{error}</span>}
                      </span>
                      <Status tone={STATE_TONE[h.state]}>{STATE_TEXT[h.state]}</Status>
                    </button>
                    {expanded && (
                      <div className="pt-1 pb-3">
                        <SentMessages billId={h.billId} stage={h.stage} />
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
          )}
        </DetailSection>
      </div>
    </DetailSheet>
  )
}
