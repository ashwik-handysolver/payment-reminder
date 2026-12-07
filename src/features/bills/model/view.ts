export type Density = 'comfortable' | 'compact'

/** The ledger's View menu choices (columns and density), remembered per browser. */
export interface LedgerColumns {
  billNo: boolean
  channels: boolean
  density: Density
}

export const DEFAULT_COLUMNS: LedgerColumns = {
  billNo: true,
  channels: true,
  density: 'comfortable',
}
