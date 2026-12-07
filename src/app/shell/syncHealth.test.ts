import { describe, expect, it } from 'vitest'

import type { SyncRunRow } from '@/types/database'

import { syncHealth } from './useWorkspace'

const now = Date.parse('2026-12-07T12:00:00+05:30')
const run = (hoursAgo: number, status: SyncRunRow['status']): SyncRunRow => {
  const at = new Date(now - hoursAgo * 3_600_000).toISOString()
  return {
    id: `r${String(hoursAgo)}`,
    org_id: 'org',
    started_at: at,
    finished_at: at,
    status,
    bills_received: 0,
    bills_created: 0,
    bills_updated: 0,
    bills_closed: 0,
    error: null,
  }
}

describe('sync health', () => {
  it('is green when the latest run succeeded within a day', () => {
    expect(syncHealth([run(5, 'failed'), run(1, 'success')], now).health).toBe('ok')
  })
  it('is amber when the latest run failed but a success is recent', () => {
    expect(syncHealth([run(3, 'success'), run(1, 'failed')], now).health).toBe('warning')
  })
  it('is red with no success in 24 hours, or no runs at all', () => {
    expect(syncHealth([run(30, 'success'), run(1, 'failed')], now).health).toBe('down')
    expect(syncHealth([], now).health).toBe('down')
  })
})
