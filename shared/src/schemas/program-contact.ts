import { z } from 'zod'

/** One way to reach a program: a labelled phone number, email or address. */
export const contactMethodSchema = z.object({
  label: z.string(),
  value: z.string(),
})

export type ContactMethod = z.infer<typeof contactMethodSchema>

// Response strings are not min(1): one odd row must not fail the whole page.
export const programContactSchema = z.object({
  publicId: z.uuid(),
  name: z.string(),
  description: z.string(),
  organizationName: z.string().nullable(),
  urgent: z.boolean(),
  available24h: z.boolean(),
  contactMethods: z.array(contactMethodSchema),
})

export type ProgramContact = z.infer<typeof programContactSchema>
