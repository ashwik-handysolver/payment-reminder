import type { RouteObject } from 'react-router'

/** Outstanding bills. The ledger and its pieces stay private to this feature. */
export const billsRoute: RouteObject = {
  path: 'bills',
  lazy: () => import('./routes/BillsPage'),
}

export { ReminderTrack } from './components/ReminderTrack'

/* For the Customers screen: the same ledger, pause flow and contact writes. */
export { useLedger, useSetContact } from './api'
export { usePauseActions, type PauseRequest } from './hooks/usePauseActions'
export {
  attentionParties,
  summarize,
  billStatus,
  BILL_STATUS_LABEL,
  type BillView,
  buildBillViews,
  groupByParty,
  type PartyView,
} from './model/ledger'
export { channelStates, pauseLabel, severityFor, type Severity } from './model/schedule'
export { contactFormSchema, type ContactFormValues, toContactChange } from './model/contact'
export type { Ledger, Party, Pause, StageOutcome } from './types'
export { ChannelGlyphs, WhatsAppGlyph } from './components/ChannelGlyphs'
export { LedgerDemo } from './components/LedgerDemo'
export { demoSummary, type LedgerSummary } from './demo'
