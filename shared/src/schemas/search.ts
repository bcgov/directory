import { z } from 'zod'
import { programContactSchema } from './program-contact.js'

/** `GET /api/v1/search?q=` query. Trimmed, 1 to 200 characters. */
export const searchQuerySchema = z.object({
  q: z.string().trim().min(1).max(200),
})

export type SearchQuery = z.infer<typeof searchQuerySchema>

/**
 * PROVISIONAL, like the program-contact schemas. Ministries and people are
 * added here once the data model defines them.
 */
export const searchResultsSchema = z.object({
  query: z.string(),
  programs: z.array(programContactSchema),
})

export type SearchResults = z.infer<typeof searchResultsSchema>
