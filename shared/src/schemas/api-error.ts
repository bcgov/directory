import { z } from 'zod'

/**
 * The error body the backend returns for any non-2xx response (NestJS's
 * default exception shape). `message` is a string, or a list of strings for
 * validation failures.
 */
export const apiErrorSchema = z.object({
  statusCode: z.number().int(),
  message: z.union([z.string(), z.array(z.string())]),
  error: z.string().optional(),
})

export type ApiError = z.infer<typeof apiErrorSchema>
