import { z } from 'zod'

import type { Ledger, Party } from '../types'

/** A customer's reminder contacts. Edits here are the prototype's; Tally stays the source later. */
export interface ContactChange {
  partyId: string
  phone: string | null
  email: string | null
  whatsappOptIn: boolean
}

/**
 * "98765 43210", "+91 98765-43210", "09876543210" → "+919876543210". Indian mobiles only
 * (10 digits starting 6–9). Null for an empty field; undefined when it can't be read.
 */
export function toE164(raw: string): string | null | undefined {
  const digits = raw.replace(/[^\d+]/g, '')
  if (digits === '') return null
  const national = digits.replace(/^\+?91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '')
  return /^[6-9]\d{9}$/.test(national) ? `+91${national}` : undefined
}

export const contactFormSchema = z
  .object({
    phone: z
      .string()
      .trim()
      .refine((v) => toE164(v) !== undefined, 'Enter a 10-digit Indian mobile number.'),
    email: z
      .string()
      .trim()
      .refine((v) => v === '' || z.email().safeParse(v).success, 'Enter a valid email address.'),
    whatsappOptIn: z.boolean(),
  })
  .refine((v) => !v.whatsappOptIn || toE164(v.phone), {
    path: ['whatsappOptIn'],
    error: 'WhatsApp needs a mobile number.',
  })

export type ContactFormValues = z.infer<typeof contactFormSchema>

export function toContactChange(partyId: string, v: ContactFormValues): ContactChange {
  return {
    partyId,
    phone: toE164(v.phone) ?? null,
    email: v.email.trim() === '' ? null : v.email.trim().toLowerCase(),
    whatsappOptIn: v.whatsappOptIn && toE164(v.phone) !== null,
  }
}

export function applyContact(ledger: Ledger, c: ContactChange): Ledger {
  return {
    ...ledger,
    parties: ledger.parties.map((p): Party =>
      p.id === c.partyId
        ? { ...p, phone: c.phone, email: c.email, whatsappOptIn: c.whatsappOptIn }
        : p,
    ),
  }
}
