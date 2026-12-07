import type { RouteObject } from 'react-router'

/** Settings. Split into its own chunk; loads on first visit. */
export const settingsRoute: RouteObject = {
  path: 'settings',
  lazy: () => import('./routes/SettingsPage'),
}
