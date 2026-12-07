import type { RouteObject } from 'react-router'

/** Customers. Split into its own chunk; loads on first visit. */
export const customersRoute: RouteObject = {
  path: 'customers',
  lazy: () => import('./routes/CustomersPage'),
}
