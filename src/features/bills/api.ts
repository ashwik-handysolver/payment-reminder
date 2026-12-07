import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { getClient, type OrgClient } from '@/lib/db'
import { todayInOrg } from '@/lib/format'

import { ledgerFromClient, writeContact, writePauses } from './data/fromDb'
import { applyContact, type ContactChange } from './model/contact'
import { applyPause, type PauseChange } from './model/pause'
import type { Ledger } from './types'

/**
 * Data access for bills. The UI only talks to `BillsRepository`, which reads the
 * `v_outstanding_bills` view and writes pause columns through the signed-in user's client.
 */
export interface BillsRepository {
  getLedger(): Promise<Ledger>
  /** Applied in order, as one write. */
  setPauses(changes: PauseChange[]): Promise<void>
  setContact(change: ContactChange): Promise<void>
}

const LATENCY_MS = 350
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

const applyAll = (ledger: Ledger, changes: PauseChange[]) =>
  changes.reduce((l, c) => applyPause(l, c.target, c.pause), ledger)

export function createRepository(
  client: () => OrgClient,
  today: () => string = todayInOrg,
): BillsRepository {
  return {
    async getLedger() {
      await wait(LATENCY_MS)
      return ledgerFromClient(client(), today())
    },
    async setPauses(changes) {
      await wait(LATENCY_MS)
      writePauses(client(), changes)
    },
    async setContact(change) {
      await wait(LATENCY_MS)
      writeContact(client(), change)
    },
  }
}

const repository: BillsRepository = createRepository(getClient)

export const ledgerKey = ['bills', 'ledger'] as const

export function useLedger() {
  return useQuery({ queryKey: ledgerKey, queryFn: () => repository.getLedger() })
}

/** Pause or resume (pause = null), optimistically. Rolls back on failure. */
export function useSetPauses() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (changes: PauseChange[]) => repository.setPauses(changes),
    onMutate: async (changes) => {
      await qc.cancelQueries({ queryKey: ledgerKey })
      const previous = qc.getQueryData<Ledger>(ledgerKey)
      if (previous) qc.setQueryData<Ledger>(ledgerKey, applyAll(previous, changes))
      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) qc.setQueryData(ledgerKey, context.previous)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ledgerKey }),
  })
}

/** Save a customer's contacts, optimistically. Rolls back on failure. */
export function useSetContact() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (change: ContactChange) => repository.setContact(change),
    onMutate: async (change) => {
      await qc.cancelQueries({ queryKey: ledgerKey })
      const previous = qc.getQueryData<Ledger>(ledgerKey)
      if (previous) qc.setQueryData<Ledger>(ledgerKey, applyContact(previous, change))
      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) qc.setQueryData(ledgerKey, context.previous)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ledgerKey }),
  })
}
