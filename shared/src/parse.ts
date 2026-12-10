import type { z } from 'zod'

/**
 * Thrown when a payload does not match the schema both sides agreed on. A
 * failure here means the backend and frontend have drifted, so it is reported
 * as a contract error rather than retried or shown to the user verbatim.
 */
export class ApiContractError extends Error {
  readonly issues: z.core.$ZodIssue[]

  constructor(context: string, issues: z.core.$ZodIssue[]) {
    const summary = issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ')
    super(`${context} did not match its schema: ${summary}`)
    this.name = 'ApiContractError'
    this.issues = issues
  }
}

/**
 * Parses `data` with `schema`, throwing {@link ApiContractError} on mismatch.
 * Unknown keys are stripped (Zod's default for objects), so a newer backend
 * can add fields without breaking an older frontend.
 */
export function parseWithSchema<S extends z.ZodType>(
  schema: S,
  data: unknown,
  context = 'Payload',
): z.output<S> {
  const result = schema.safeParse(data)
  if (!result.success) {
    throw new ApiContractError(context, result.error.issues)
  }
  return result.data
}
