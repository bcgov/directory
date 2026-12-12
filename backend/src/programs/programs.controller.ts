import { Controller, Get, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import {
  programSearchQuerySchema,
  programSearchResultsSchema,
  type ProgramSearchQuery,
  type ProgramSearchResults,
} from '@directory/shared'
import { ZodResponse } from '../common/zod/zod-response.interceptor'
import { ZodValidationPipe } from '../common/zod/zod-validation.pipe'
import { ProgramsService } from './programs.service'

@ApiTags('programs')
@Controller({ path: 'programs', version: '1' })
export class ProgramsController {
  constructor(private readonly programs: ProgramsService) {}

  /** Public program contact search; no sign-in. */
  @Get()
  @ZodResponse(programSearchResultsSchema)
  search(
    @Query(new ZodValidationPipe(programSearchQuerySchema)) query: ProgramSearchQuery,
  ): Promise<ProgramSearchResults> {
    return this.programs.search(query)
  }
}
