import type { RouteObject } from 'react-router'

/** Tally sync. Split into its own chunk; loads on first visit. */
export const syncRoute: RouteObject = {
  path: 'sync',
  lazy: () => import('./routes/SyncPage'),
}
