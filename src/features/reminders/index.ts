import type { RouteObject } from 'react-router'

/** Reminders. Split into its own chunk; loads on first visit. */
export const remindersRoute: RouteObject = {
  path: 'reminders',
  lazy: () => import('./routes/RemindersPage'),
}

export { type LogEntry, useReminderLog } from './api'
export { MessagePreview, SentMessages } from './components/MessagePreview'
