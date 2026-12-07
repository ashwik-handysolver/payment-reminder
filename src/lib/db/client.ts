import type { DateOnly, ProfileRow, TableName, Tables, ViewName, Views } from '@/types/database'

import { type TableData, vCustomerOutstanding, vOutstandingBills } from './views'

/**
 * An in-memory database with the guarantees the Postgres one will have:
 * - org isolation (what RLS does): a client sees and changes only its user's organisation;
 * - unique constraints, including (bill_id, stage, channel) on reminders, so a reminder can
 *   never be recorded twice;
 * - copies out, never references, so nothing outside can change a row without a write.
 */

export type DbErrorCode = 'not_authenticated' | 'rls_violation' | 'unique_violation'

export class DbError extends Error {
  readonly code: DbErrorCode
  constructor(code: DbErrorCode, message: string) {
    super(message)
    this.name = 'DbError'
    this.code = code
  }
}

/** The column that ties each table to an organisation. */
const ORG_COLUMN: Record<TableName, string> = {
  organizations: 'id',
  profiles: 'organization_id',
  customers: 'org_id',
  bills: 'org_id',
  reminder_rules: 'org_id',
  message_templates: 'org_id',
  reminders: 'org_id',
  sync_runs: 'org_id',
  connector_keys: 'org_id',
}

/** Unique constraints beyond the primary key, as key functions. */
const UNIQUE: Partial<Record<TableName, { name: string; key: (row: never) => string }>> = {
  customers: {
    name: 'customers_org_ledger_key',
    key: (r: Tables['customers']) => `${r.org_id}|${r.tally_ledger_name.toLowerCase()}`,
  },
  bills: { name: 'bills_org_bill_no_key', key: (r: Tables['bills']) => `${r.org_id}|${r.bill_no}` },
  reminders: {
    name: 'reminders_bill_stage_channel_key',
    key: (r: Tables['reminders']) => `${r.bill_id}|${String(r.stage)}|${r.channel ?? '-'}`,
  },
}

const field = (row: object, column: string) => (row as Record<string, unknown>)[column]
const orgOf = (table: TableName, row: object) => field(row, ORG_COLUMN[table]) as string
const copy = <T>(row: T): T => structuredClone(row)

/** Columns a client may change: never the id or the org. */
export type Patch<T extends TableName> = Partial<
  Omit<Tables[T], 'id' | 'org_id' | 'organization_id'>
>

export interface OrgClient {
  readonly user: ProfileRow
  readonly orgId: string
  select<T extends TableName>(table: T, where?: (row: Tables[T]) => boolean): Tables[T][]
  view<V extends ViewName>(name: V): Views[V][]
  /**
   * Insert rows into the user's org. `onConflict: 'ignore'` skips rows that break a unique
   * constraint (Postgres `on conflict do nothing`) and returns only what was inserted.
   */
  insert<T extends TableName>(
    table: T,
    rows: Tables[T][],
    options?: { onConflict?: 'error' | 'ignore' },
  ): Tables[T][]
  /** Rows outside the user's org are not visible, so they are silently left alone. */
  update<T extends TableName>(table: T, ids: readonly string[], patch: Patch<T>): Tables[T][]
}

export interface Database {
  /** A client acting as this user. Throws when the user has no profile. */
  connect(userId: string): OrgClient
}

const VIEWS: { [V in ViewName]: (data: TableData, today: DateOnly) => Views[V][] } = {
  v_outstanding_bills: vOutstandingBills,
  v_customer_outstanding: vCustomerOutstanding,
}

export function createDatabase(initial: TableData, options: { today: () => DateOnly }): Database {
  const data: TableData = structuredClone(initial)
  const rows = <T extends TableName>(table: T) => data[table] as Tables[T][]

  function scoped(orgId: string): TableData {
    const out = {} as Record<TableName, object[]>
    for (const table of Object.keys(data) as TableName[]) {
      out[table] = (data[table] as object[]).filter((r) => orgOf(table, r) === orgId)
    }
    return out as TableData
  }

  return {
    connect(userId) {
      const user = data.profiles.find((p) => p.id === userId)
      if (!user) throw new DbError('not_authenticated', 'No signed-in user.')
      const orgId = user.organization_id
      const visible = (table: TableName, row: object) => orgOf(table, row) === orgId

      return {
        user: copy(user),
        orgId,
        select(table, where) {
          return rows(table)
            .filter((r) => visible(table, r) && (!where || where(r)))
            .map(copy)
        },
        view(name) {
          const compute = VIEWS[name] as (d: TableData, today: DateOnly) => Views[typeof name][]
          return compute(scoped(orgId), options.today()).map(copy)
        },
        insert(table, newRows, { onConflict = 'error' } = {}) {
          const existing = rows(table)
          const unique = UNIQUE[table] as
            { name: string; key: (row: Tables[typeof table]) => string } | undefined
          const ids = new Set(existing.map((r) => field(r, 'id')))
          const keys = new Set(unique ? existing.map((r) => unique.key(r)) : [])
          const inserted: Tables[typeof table][] = []
          for (const row of newRows) {
            if (!visible(table, row)) {
              throw new DbError(
                'rls_violation',
                `New row violates row-level security policy for table "${table}".`,
              )
            }
            const key = unique?.key(row)
            const clash = ids.has(field(row, 'id')) || (key !== undefined && keys.has(key))
            if (clash) {
              if (onConflict === 'ignore') continue
              throw new DbError(
                'unique_violation',
                `Duplicate key value violates unique constraint "${unique?.name ?? `${table}_pkey`}".`,
              )
            }
            ids.add(field(row, 'id'))
            if (key !== undefined) keys.add(key)
            existing.push(copy(row))
            inserted.push(copy(row))
          }
          return inserted
        },
        update(table, ids, patch) {
          const wanted = new Set(ids)
          const changed: Tables[typeof table][] = []
          const list = rows(table)
          list.forEach((row, i) => {
            if (!wanted.has(field(row, 'id') as string) || !visible(table, row)) return
            const next = { ...row, ...patch }
            list[i] = next
            changed.push(copy(next))
          })
          return changed
        },
      }
    },
  }
}
