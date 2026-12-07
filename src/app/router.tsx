import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'

import { billsRoute } from '@/features/bills'
import { customersRoute } from '@/features/customers'
import { designRoute } from '@/features/design'
import { overviewRoute } from '@/features/overview'
import { remindersRoute } from '@/features/reminders'
import { settingsRoute } from '@/features/settings'
import { syncRoute } from '@/features/sync'
import { templatesRoute } from '@/features/templates'

import { RouteErrorBoundary } from './errors/RouteErrorBoundary'
import { ScreenErrorBoundary } from './errors/ScreenErrorBoundary'
import { AppShell } from './shell/AppShell'

/** Each screen is its own chunk and its own error boundary: one failure keeps the shell up. */
const screen = (route: RouteObject): RouteObject => ({
  ...route,
  errorElement: <ScreenErrorBoundary />,
})

export const router = createBrowserRouter([
  {
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        element: <AppShell />,
        errorElement: <RouteErrorBoundary />,
        children: [
          { index: true, element: <Navigate to="/bills" replace /> },
          screen(overviewRoute),
          screen(billsRoute),
          screen(customersRoute),
          screen(remindersRoute),
          screen(templatesRoute),
          screen(syncRoute),
          screen(settingsRoute),
          // Unknown paths inside the app keep the sidebar.
          {
            path: '*',
            loader: () => {
              // eslint-disable-next-line @typescript-eslint/only-throw-error
              throw new Response('Not found', { status: 404 })
            },
            errorElement: <ScreenErrorBoundary />,
          },
        ],
      },
      // The design system reference sits outside the shell (it has its own navigation).
      designRoute,
    ],
  },
])
