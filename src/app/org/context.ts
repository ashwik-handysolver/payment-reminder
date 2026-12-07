import { createContext, useContext } from 'react'

import type { OrgClient } from '@/lib/db'
import type { ProfileRole } from '@/types/database'

export interface OrgContextValue {
  orgId: string
  orgName: string
  /** IANA zone; dates and "days overdue" are counted in it. */
  timezone: string
  user: { id: string; name: string; email: string; role: ProfileRole; initials: string }
  /** The org-scoped data client (stands in for the Supabase client under RLS). */
  client: OrgClient
}

export const OrgContext = createContext<OrgContextValue | null>(null)

/** The signed-in user's organisation. Only inside <OrgProvider> (the shell). */
export function useOrg(): OrgContextValue {
  const value = useContext(OrgContext)
  if (!value) throw new Error('useOrg() must be used inside <OrgProvider>.')
  return value
}
