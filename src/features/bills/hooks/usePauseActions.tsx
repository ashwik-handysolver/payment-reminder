import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { todayInOrg } from '@/lib/format'

import { ledgerKey, useSetPauses } from '../api'
import { PauseDialog } from '../components/PauseDialog'
import { type PauseChange, pauseSnapshot, type PauseTarget, toPause } from '../model/pause'
import type { Ledger } from '../types'

export interface PauseRequest {
  /** One target, or several (e.g. customers selected in bulk); Undo restores them all. */
  target: PauseTarget | PauseTarget[]
  /** Who or what, for titles and toasts: "Sharma Traders", "3 bills", "bill SI/1043". */
  subject: string
  /** Runs once the change is sent, e.g. to clear a selection. */
  onDone?: () => void
}

/**
 * Pause and resume with one Undo path. Every change takes a snapshot first, so Undo puts
 * back exactly what was there (including per-bill pauses a customer resume cleared).
 */
export function usePauseActions() {
  const qc = useQueryClient()
  const mutation = useSetPauses()
  // Kept after close so the title doesn't blank out during the exit animation.
  const [request, setRequest] = useState<PauseRequest | null>(null)
  const [open, setOpen] = useState(false)
  const today = todayInOrg()

  const commit = (pause: PauseChange['pause'], target: PauseRequest['target'], message: string) => {
    const targets = Array.isArray(target) ? target : [target]
    const changes: PauseChange[] = targets.map((t) => ({ target: t, pause }))
    const ledger = qc.getQueryData<Ledger>(ledgerKey)
    const undo = ledger ? targets.flatMap((t) => pauseSnapshot(ledger, t)) : []
    mutation.mutate(changes, {
      onSuccess: () => {
        toast.success(message, {
          action: undo.length
            ? {
                label: 'Undo',
                onClick: () => {
                  mutation.mutate(undo, {
                    onError: () => toast.error('Couldn’t undo. Try again.'),
                  })
                },
              }
            : undefined,
        })
      },
      onError: () => {
        toast.error('Couldn’t save. Nothing was changed.')
      },
    })
  }

  const resume = ({ target, subject, onDone }: PauseRequest) => {
    commit(null, target, `Reminders resumed for ${subject}`)
    onDone?.()
  }

  const requestPause = (r: PauseRequest) => {
    setRequest(r)
    setOpen(true)
  }

  const dialog = (
    <PauseDialog
      open={open}
      onOpenChange={setOpen}
      title={request ? `Pause reminders for ${request.subject}` : ''}
      description={
        request && (Array.isArray(request.target) || request.target.kind === 'party')
          ? 'No WhatsApp or email reminders go to this customer for any bill, including new ones synced from Tally. This overrides each bill’s own setting. When reminders resume, only the latest stage that fell due is sent.'
          : 'No WhatsApp or email reminders go out for these bills. When reminders resume, only the latest stage that fell due is sent; earlier ones are skipped, not sent in a burst.'
      }
      today={today}
      onSubmit={(values) => {
        if (!request) return
        const pause = toPause(values)
        commit(pause, request.target, `Reminders paused for ${request.subject}`)
        request.onDone?.()
        setOpen(false)
      }}
    />
  )

  return { requestPause, resume, dialog, pending: mutation.isPending }
}
