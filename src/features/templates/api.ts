import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { getClient } from '@/lib/db'
import type { MessageTemplateRow } from '@/types/database'

const LATENCY_MS = 300
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
export const templatesKey = ['templates'] as const

export function useTemplates() {
  return useQuery({
    queryKey: templatesKey,
    queryFn: async () => {
      await wait(LATENCY_MS)
      const client = getClient()
      return {
        orgName: client.select('organizations')[0]?.name ?? '',
        templates: client
          .select('message_templates', (t) => t.is_active)
          .sort((a, b) => a.stage - b.stage || a.channel.localeCompare(b.channel)),
      }
    },
  })
}

export interface TemplateEdit {
  id: string
  body: string
  subject: string | null
}

/**
 * Save wording. A changed WhatsApp template has to go back to Meta for approval, so it
 * returns to "pending"; email needs no approval.
 */
export function useSaveTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (edit: TemplateEdit) => {
      await wait(LATENCY_MS)
      const client = getClient()
      const current = client.select('message_templates', (t) => t.id === edit.id)[0]
      if (!current) throw new Error('Template not found')
      const patch: Partial<MessageTemplateRow> = {
        body: edit.body,
        subject: edit.subject,
        updated_at: new Date().toISOString(),
      }
      if (current.channel === 'whatsapp' && current.body !== edit.body)
        patch.meta_status = 'pending'
      client.update('message_templates', [edit.id], patch)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: templatesKey }),
  })
}
