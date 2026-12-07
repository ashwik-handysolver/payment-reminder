import type { RouteObject } from 'react-router'

/** Overview. Split into its own chunk; loads on first visit. */
export const overviewRoute: RouteObject = {
  path: 'overview',
  lazy: () => import('./routes/OverviewPage'),
}
