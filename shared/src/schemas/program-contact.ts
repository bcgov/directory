import { z } from 'zod'

export const PROGRAM_SEARCH_PAGE_SIZE = 10
export const PROGRAM_SEARCH_MAX_QUERY_LENGTH = 100
// Bounds how far a caller can page, and so how much of the directory one client can walk.
export const PROGRAM_SEARCH_MAX_PAGE = 1000

/** `GET /api/v1/programs` query. An empty or absent `q` lists every program. */
export const programSearchQuerySchema = z.object({
  q: z.string().trim().max(PROGRAM_SEARCH_MAX_QUERY_LENGTH).default(''),
  page: z.coerce.number().int().min(1).max(PROGRAM_SEARCH_MAX_PAGE).default(1),
})

export type ProgramSearchQuery = z.infer<typeof programSearchQuerySchema>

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
  /** The owning organization, or null when it is not public and active. */
  organizationName: z.string().nullable(),
  /** Priority services get a red edge and the "24/7" badge. */
  priorityService: z.boolean(),
  contactMethods: z.array(contactMethodSchema),
})

export type ProgramContact = z.infer<typeof programContactSchema>

export const programSearchResultsSchema = z.object({
  items: z.array(programContactSchema).max(PROGRAM_SEARCH_PAGE_SIZE),
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  total: z.number().int().min(0),
})

export type ProgramSearchResults = z.infer<typeof programSearchResultsSchema>
