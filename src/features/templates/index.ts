import type { RouteObject } from 'react-router'

/** Templates. Split into its own chunk; loads on first visit. */
export const templatesRoute: RouteObject = {
  path: 'templates',
  lazy: () => import('./routes/TemplatesPage'),
}
