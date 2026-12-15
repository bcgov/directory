import { z } from "zod";

// Same names and shapes as search.ts on GPD-32's branch. Delete these two when that merges, and
// import them from './search.js' so there is one definition.
export const ministryLeaderSchema = z.object({
  role: z.enum(["premier", "minister"]),
  name: z.string(),
  acting: z.boolean(),
});

export const ministryDeputySchema = z.object({
  name: z.string(),
  acting: z.boolean(),
});

/** An API-owned key, not `organization_type.code` (ADR 0018). */
export const ministryGroupSchema = z.object({
  key: z.enum(["premier-office", "ministry"]),
  name: z.string(),
});

export type MinistryGroup = z.infer<typeof ministryGroupSchema>;

/** A Browse card. People carry no id; the leader and deputy are null when there is none to show. */
export const ministrySummarySchema = z.object({
  publicId: z.uuid(),
  name: z.string(),
  leader: ministryLeaderSchema.nullable().default(null),
  deputy: ministryDeputySchema.nullable().default(null),
});

export type MinistrySummary = z.infer<typeof ministrySummarySchema>;

/** `GET /api/v1/ministries`. Groups in display order, none empty; ministries by name. */
export const ministryListSchema = z.object({
  groups: z.array(
    z.object({
      group: ministryGroupSchema,
      ministries: z.array(ministrySummarySchema),
    }),
  ),
});

export type MinistryList = z.infer<typeof ministryListSchema>;

export const ministryParamsSchema = z.object({ publicId: z.uuid() });

export type MinistryParams = z.infer<typeof ministryParamsSchema>;

/** `GET /api/v1/ministries/:publicId`. */
export const ministryPageSchema = z.object({
  publicId: z.uuid(),
  name: z.string(),
  group: ministryGroupSchema,
});

export type MinistryPage = z.infer<typeof ministryPageSchema>;
