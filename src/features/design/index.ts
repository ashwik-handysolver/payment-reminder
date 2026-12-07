import type { RouteObject } from 'react-router'

/** Hidden route showcasing every token and component. Not linked from the app navigation. */
export const designRoute: RouteObject = {
  path: 'design',
  lazy: () => import('./routes/DesignPage'),
}
