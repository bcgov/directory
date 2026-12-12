import { BadRequestException, type PipeTransform } from '@nestjs/common'
import type { z } from '@directory/shared'

/**
 * Validates a request body, query or param with a shared schema, e.g.
 * `@Query(new ZodValidationPipe(programSearchQuerySchema)) query: ProgramSearchQuery`.
 */
export class ZodValidationPipe<S extends z.ZodType> implements PipeTransform<unknown, z.output<S>> {
  constructor(private readonly schema: S) {}

  transform(value: unknown): z.output<S> {
    const result = this.schema.safeParse(value)
    if (!result.success) {
      throw new BadRequestException(
        result.error.issues.map(
          (issue) => `${issue.path.join('.') || 'request'}: ${issue.message}`,
        ),
      )
    }
    return result.data
  }
}
