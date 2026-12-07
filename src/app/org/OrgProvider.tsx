import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'

import { getClient } from '@/lib/db'

import { OrgContext, type OrgContextValue } from './context'

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')

function loadOrg(): OrgContextValue {
  // Until sign-in lands this is the demo owner's session; the shape won't change.
  const client = getClient()
  const org = client.select('organizations')[0]
  if (!org) throw new Error('The signed-in user has no organisation.')
  const u = client.user
  return {
    orgId: org.id,
    orgName: org.name,
    timezone: org.timezone,
    user: {
      id: u.id,
      name: u.full_name,
      email: u.email,
      role: u.role,
      initials: initialsOf(u.full_name),
    },
    client,
  }
}

/**
 * The signed-in user's organisation, for everything inside the shell. Children render only
 * once it's known, so `useOrg()` always has a value. A failure goes to the route's boundary.
 */
export function OrgProvider({ children }: { children: ReactNode }) {
  const org = useQuery({ queryKey: ['org'], queryFn: loadOrg, staleTime: Infinity })
  if (org.isError) throw org.error
  if (!org.data) return null
  return <OrgContext.Provider value={org.data}>{children}</OrgContext.Provider>
}
