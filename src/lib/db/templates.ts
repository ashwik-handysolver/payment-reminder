/** Variables a reminder template can use, e.g. "Dear {{party_name}}". */
export const TEMPLATE_VARIABLES = [
  'party_name',
  'bill_no',
  'amount',
  'due_date',
  'days_overdue',
  'org_name',
] as const
export type TemplateVariable = (typeof TEMPLATE_VARIABLES)[number]

const PLACEHOLDER = /\{\{\s*([a-z_]+)\s*\}\}/g

/** Fills {{variables}}. Unknown names are left as they are, so a typo shows up in review. */
export function renderTemplate(body: string, values: Record<TemplateVariable, string>): string {
  return body.replace(PLACEHOLDER, (match, name: string) =>
    name in values ? values[name as TemplateVariable] : match,
  )
}

/** Variables used in a template body, in order of first use. */
export function templateVariables(body: string): string[] {
  return [...new Set([...body.matchAll(PLACEHOLDER)].map((m) => m[1] ?? ''))]
}
