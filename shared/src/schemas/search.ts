import { z } from "zod";
import { programContactSchema } from "./program-contact.js";

export const SEARCH_PAGE_SIZE = 10;
export const SEARCH_MAX_QUERY_LENGTH = 100;
// Bounds how far a caller can page, and so how much of the directory one client can walk.
export const SEARCH_MAX_PAGE = 1000;

export const searchResultTypeSchema = z.enum(["program", "ministry"]);

export type SearchResultType = z.infer<typeof searchResultTypeSchema>;

/** `GET /api/v1/search` query. No `type` searches every type. */
export const searchQuerySchema = z.object({
  // Postgres rejects NUL in text, so it would be a 500 rather than a 400.
  q: z
    .string()
    .trim()
    .max(SEARCH_MAX_QUERY_LENGTH)
    .refine((q) => !q.includes("\u0000"), {
      message: "Contains an invalid character",
    })
    .default(""),
  type: searchResultTypeSchema.optional(),
  page: z.coerce.number().int().min(1).max(SEARCH_MAX_PAGE).default(1),
});

export type SearchQuery = z.infer<typeof searchQuerySchema>;

export const programResultSchema = programContactSchema.extend({
  type: z.literal("program"),
});

export type ProgramResult = z.infer<typeof programResultSchema>;

export const ministryLeaderSchema = z.object({
  role: z.enum(["premier", "minister"]),
  name: z.string(),
  acting: z.boolean(),
});

export const ministryDeputySchema = z.object({
  name: z.string(),
  acting: z.boolean(),
});

/**
 * A ministry or office: public id and name, with its current leader and first deputy by name.
 * People carry no id. The leader and deputy default to null so a new frontend can read a response
 * from a backend that predates them.
 */
export const ministryResultSchema = z.object({
  type: z.literal("ministry"),
  publicId: z.uuid(),
  name: z.string(),
  leader: ministryLeaderSchema.nullable().default(null),
  deputy: ministryDeputySchema.nullable().default(null),
});

export type MinistryResult = z.infer<typeof ministryResultSchema>;

export const searchResultSchema = z.discriminatedUnion("type", [
  programResultSchema,
  ministryResultSchema,
]);

export type SearchResult = z.infer<typeof searchResultSchema>;

export const searchResultsSchema = z.object({
  items: z.array(searchResultSchema).max(SEARCH_PAGE_SIZE),
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  total: z.number().int().min(0),
});

export type SearchResults = z.infer<typeof searchResultsSchema>;
