import { useQuery } from '@tanstack/react-query'

import type { SyncRunRow } from '@/types/database'

import { useOrg } from '../org/context'

export type SyncHealth = 'ok' | 'warning' | 'down'

export interface Workspace {
  orgName: string
  user: { name: string; email: string; initials: string }
  sync: { health: SyncHealth; label: string; at: string | null }
}

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Green: the latest run succeeded within a day. Amber: the latest run failed (or partly
 * failed) but a success is less than a day old. Red: no successful run in 24 hours.
 */
export function syncHealth(runs: SyncRunRow[], now: number): Workspace['sync'] {
  const finished = runs
    .filter((r) => r.finished_at !== null)
    .sort((a, b) => (b.finished_at ?? '').localeCompare(a.finished_at ?? ''))
  const latest = finished[0]
  const lastSuccess = finished.find((r) => r.status === 'success')
  const fresh = lastSuccess?.finished_at
    ? now - Date.parse(lastSuccess.finished_at) < DAY_MS
    : false
  if (!fresh) {
    return {
      health: 'down',
      label: 'No successful sync in 24 hours',
      at: latest?.finished_at ?? null,
    }
  }
  if (latest && latest.status !== 'success') {
    return { health: 'warning', label: 'Last sync failed', at: latest.finished_at }
  }
  return { health: 'ok', label: 'Tally sync healthy', at: latest?.finished_at ?? null }
}

/** The org and user (from the org context) plus live sync health, for the sidebar footer. */
export function useWorkspace() {
  const org = useOrg()
  const sync = useQuery({
    queryKey: ['sync-health', org.orgId],
    refetchInterval: 60_000,
    queryFn: () => syncHealth(org.client.select('sync_runs'), Date.now()),
  })
  const data: Workspace | undefined = sync.data && {
    orgName: org.orgName,
    user: org.user,
    sync: sync.data,
  }
  return { data }
}
