import { todayInOrg } from '@/lib/format'

import { createDatabase, type Database, type OrgClient } from './client'
import { SEED_OWNER_ID, seedDatabase } from './seed'

/**
 * The prototype's backend: an in-memory database seeded with demo data, with org isolation,
 * unique constraints and the two views. Swapping in Postgres later only replaces this module.
 */

let database: Database | null = null

export function getDatabase(): Database {
  database ??= createDatabase(seedDatabase({ today: todayInOrg() }), { today: () => todayInOrg() })
  return database
}

/** The signed-in user's client. Until sign-in lands (Stage 2), that is the demo owner. */
export function getClient(): OrgClient {
  return getDatabase().connect(SEED_OWNER_ID)
}

export { createDatabase, DbError, type Database, type OrgClient, type Patch } from './client'
export {
  availableChannels,
  isPauseActive,
  nextReminder,
  type NextReminder,
  planRun,
  type RunPlan,
  STAGE_OFFSET,
  stageDate,
  STAGES,
} from './rules'
export {
  OTHER_ORG_ID,
  OTHER_OWNER_ID,
  SEED_ORG_ID,
  SEED_OWNER_ID,
  SEED_STAFF_ID,
  seedDatabase,
  type SeedOptions,
} from './seed'
export {
  renderTemplate,
  TEMPLATE_VARIABLES,
  type TemplateVariable,
  templateVariables,
} from './templates'
export { stageStatus, type TableData, vCustomerOutstanding, vOutstandingBills } from './views'
