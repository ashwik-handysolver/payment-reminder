import { motion } from 'framer-motion'
import { Mail, Pencil } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { EmptyState, ErrorState, PageHeader, Status } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { WhatsAppGlyph } from '@/features/bills'
import { renderTemplate, TEMPLATE_VARIABLES, templateVariables } from '@/lib/db'
import { pageVariants } from '@/lib/motion'
import type { MessageTemplateRow, TemplateStatus } from '@/types/database'

import { useSaveTemplate, useTemplates } from '../api'

const STAGE_NAME = {
  1: 'R1 · Friendly, on the due date',
  2: 'R2 · Follow-up, 10 days later',
  3: 'R3 · Firm, 25 days later',
} as const
const META: Record<
  TemplateStatus,
  { tone: 'success' | 'due' | 'failed' | 'neutral'; text: string }
> = {
  approved: { tone: 'success', text: 'Approved by Meta' },
  pending: { tone: 'due', text: 'Pending Meta review' },
  rejected: { tone: 'failed', text: 'Rejected by Meta' },
  draft: { tone: 'neutral', text: 'Draft' },
}

const sample = (orgName: string) => ({
  party_name: 'Sharma Medical Hall',
  bill_no: 'NKA/26-27/1043',
  amount: '₹1,26,204.00',
  due_date: '27 Nov 2026',
  days_overdue: '10',
  org_name: orgName,
})

function TemplateCard({ t, orgName }: { t: MessageTemplateRow; orgName: string }) {
  const save = useSaveTemplate()
  const [editing, setEditing] = useState(false)
  const [body, setBody] = useState(t.body)
  const [subject, setSubject] = useState(t.subject ?? '')
  const unknown = templateVariables(body).filter(
    (v) => !(TEMPLATE_VARIABLES as readonly string[]).includes(v),
  )
  const preview = renderTemplate(editing ? body : t.body, sample(orgName))
  const isWa = t.channel === 'whatsapp'
  const meta = META[t.meta_status]

  return (
    <article className="flex flex-col gap-4 border-t border-border py-5">
      <header className="flex flex-wrap items-center gap-3">
        {isWa ? (
          <WhatsAppGlyph className="text-ink-muted" />
        ) : (
          <Mail aria-hidden className="size-4 text-ink-muted" />
        )}
        <h3 className="text-sm font-medium text-ink">{isWa ? 'WhatsApp' : 'Email'}</h3>
        {isWa && <Status tone={meta.tone}>{meta.text}</Status>}
        {!editing && (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            onClick={() => {
              setEditing(true)
            }}
          >
            <Pencil aria-hidden />
            Edit
          </Button>
        )}
      </header>
      <div className="grid gap-6 lg:grid-cols-2">
        {editing ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              if (unknown.length || !body.trim()) return
              save.mutate(
                { id: t.id, body: body.trim(), subject: isWa ? null : subject.trim() || null },
                {
                  onSuccess: () =>
                    toast.success(
                      isWa && body.trim() !== t.body
                        ? 'Saved. Sent to Meta for approval; the approved version is used until then.'
                        : 'Template saved',
                    ),
                  onError: () => toast.error('Couldn’t save the template.'),
                },
              )
              setEditing(false)
            }}
          >
            {!isWa && (
              <Field label="Subject">
                <Input
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value)
                  }}
                />
              </Field>
            )}
            <Field
              label="Message"
              error={
                unknown.length
                  ? `Unknown ${unknown.length === 1 ? 'variable' : 'variables'}: ${unknown.map((v) => `{{${v}}}`).join(', ')}`
                  : !body.trim()
                    ? 'The message can’t be empty.'
                    : undefined
              }
              description={`Variables: ${TEMPLATE_VARIABLES.map((v) => `{{${v}}}`).join(' ')}`}
            >
              <Textarea
                rows={7}
                value={body}
                onChange={(e) => {
                  setBody(e.target.value)
                }}
                className="mono text-xs"
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setBody(t.body)
                  setSubject(t.subject ?? '')
                  setEditing(false)
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={unknown.length > 0 || !body.trim()}
              >
                Save
              </Button>
            </div>
          </form>
        ) : (
          <pre className="mono text-xs leading-5 whitespace-pre-wrap text-ink-muted">
            {!isWa && t.subject && <span className="block text-ink">Subject: {t.subject}</span>}
            {t.body}
          </pre>
        )}
        <div
          aria-label="Preview"
          className={
            isWa ? 'rounded-md bg-sunken p-4' : 'rounded-md border border-border bg-canvas'
          }
        >
          {isWa ? (
            <p className="ml-auto max-w-[90%] rounded-lg rounded-tr-xs bg-surface px-3 py-2 text-sm whitespace-pre-line text-ink shadow-xs">
              {preview}
            </p>
          ) : (
            <>
              <p className="border-b border-border px-4 py-2.5 text-sm font-medium text-ink">
                {renderTemplate(editing ? subject : (t.subject ?? ''), sample(orgName)) ||
                  'Payment reminder'}
              </p>
              <p className="px-4 py-3 text-sm whitespace-pre-line text-ink">{preview}</p>
            </>
          )}
        </div>
      </div>
    </article>
  )
}

/** Templates: the wording for each stage and channel, with a live preview. */
export function Component() {
  const q = useTemplates()
  useEffect(() => {
    document.title = 'Templates · Payment Reminders'
  }, [])
  const byStage = useMemo(() => {
    const m = new Map<number, MessageTemplateRow[]>()
    for (const t of q.data?.templates ?? []) m.set(t.stage, [...(m.get(t.stage) ?? []), t])
    return m
  }, [q.data])

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate">
      <PageHeader
        title="Templates"
        description="What each reminder says. The preview uses a sample bill."
      />
      {q.isPending ? (
        <div className="flex flex-col gap-6" aria-busy>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-48 w-full" />
          ))}
        </div>
      ) : q.isError ? (
        <ErrorState
          title="Couldn’t load templates"
          onRetry={() => {
            void q.refetch()
          }}
        />
      ) : byStage.size === 0 ? (
        <EmptyState
          title="No templates yet"
          description="Templates for each reminder stage appear here."
        />
      ) : (
        [...byStage.entries()].map(([stage, list]) => (
          <section key={stage} className="mt-6 first:mt-2">
            <h2 className="display text-xl text-ink">{STAGE_NAME[stage as 1 | 2 | 3]}</h2>
            {list.map((t) => (
              <TemplateCard key={t.id} t={t} orgName={q.data.orgName} />
            ))}
          </section>
        ))
      )}
    </motion.div>
  )
}
