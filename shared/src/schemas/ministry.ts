import { z } from "zod";
import {
  contactMethodSchema,
  programContactSchema,
} from "./program-contact.js";
import { ministryDeputySchema, ministryLeaderSchema } from "./search.js";

/** An API-owned key, not `organization_type.code` (ADR 0018). */
export const ministryGroupSchema = z.object({
  key: z.enum(["premier-office", "ministry"]),
  name: z.string(),
});

export type MinistryGroup = z.infer<typeof ministryGroupSchema>;

/** A Browse card. People carry no id. */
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

export const mailAddressSchema = z.object({
  address1: z.string(),
  address2: z.string().nullable(),
  city: z.string().nullable(),
  province: z.string().nullable(),
  postalCode: z.string().nullable(),
});

export type MailAddress = z.infer<typeof mailAddressSchema>;

/** An office's published contact, in display order. Null instead when it has no address and no methods. */
export const officeContactSchema = z.object({
  mail: mailAddressSchema.nullable(),
  contactMethods: z.array(contactMethodSchema),
});

export type OfficeContact = z.infer<typeof officeContactSchema>;

/**
 * A position with a current holder: the acting holder while there is one, otherwise the
 * substantive holder. A vacant position is not listed. People and positions carry no id.
 */
export const ministryPositionSchema = z.object({
  role: z.enum(["premier", "minister", "minister-of-state", "deputy-minister"]),
  title: z.string(),
  holder: z.object({ name: z.string(), acting: z.boolean() }),
  office: officeContactSchema.nullable(),
});

export type MinistryPosition = z.infer<typeof ministryPositionSchema>;

/** A program on the ministry page. The description is carried for urgent programs only, else null. */
export const ministryProgramSchema = programContactSchema
  .pick({
    publicId: true,
    name: true,
    urgent: true,
    available24h: true,
    contactMethods: true,
  })
  .extend({ description: z.string().nullable() });

export type MinistryProgram = z.infer<typeof ministryProgramSchema>;

/** `GET /api/v1/ministries/:publicId`. Positions in display order; programs by name. */
export const ministryPageSchema = z.object({
  publicId: z.uuid(),
  name: z.string(),
  group: ministryGroupSchema,
  positions: z.array(ministryPositionSchema),
  generalEnquiries: officeContactSchema.nullable(),
  mediaEnquiries: officeContactSchema.nullable(),
  programs: z.array(ministryProgramSchema),
});

export type MinistryPage = z.infer<typeof ministryPageSchema>;
