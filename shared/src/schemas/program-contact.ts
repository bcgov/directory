import { z } from 'zod'

/**
 * PROVISIONAL. These shapes follow the splash-page mock-up so the page can be
 * built before the directory data model exists. Replace them with schemas
 * derived from the agreed DB model when the API lands; the frontend reads
 * program contacts only through `services/directory.ts`, so the change stays
 * in one place.
 */

/** One way to reach a program: a labelled phone number, email or address. */
export const contactMethodSchema = z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})

export type ContactMethod = z.infer<typeof contactMethodSchema>

export const programContactSchema = z.object({
  name: z.string().min(1),
  description: z.string(),
  /** Report-a-danger lines (abuse, wildfire, poaching) get a red edge. */
  urgent: z.boolean().default(false),
  /** Shows the "24 hours" badge. */
  available24h: z.boolean().default(false),
  contactMethods: z.array(contactMethodSchema).min(1),
})

export type ProgramContact = z.infer<typeof programContactSchema>

/** A gov.bc.ca home-page topic and the program contacts grouped under it. */
export const programTopicSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  programs: z.array(programContactSchema).min(1),
})

export type ProgramTopic = z.infer<typeof programTopicSchema>

export const programTopicListSchema = z.array(programTopicSchema)
