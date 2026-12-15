import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import type { Request } from 'express'
import {
  searchQuerySchema,
  searchResultsSchema,
  type SearchQuery,
  type SearchResults,
} from '@directory/shared'
import { AuditAction } from '../access/audit-action.decorator'
import { recordAuditDetail } from '../access/audit-detail'
import { OptionalAuthGuard } from '../auth/auth.guard'
import { ZodResponse } from '../common/zod/zod-response.interceptor'
import { ZodValidationPipe } from '../common/zod/zod-validation.pipe'
import { SearchService } from './search.service'

@ApiTags('search')
@Controller({ path: 'search', version: '1' })
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  /**
   * Directory search for everyone (ADR 0022). Signed in, it is audited under
   * the SSO session; not signed in, under the public session cookie, and it
   * counts toward that session's limit.
   */
  @Get()
  @ApiBearerAuth()
  @UseGuards(OptionalAuthGuard)
  @AuditAction('SEARCH')
  @ZodResponse(searchResultsSchema)
  async search(
    @Query(new ZodValidationPipe(searchQuerySchema)) query: SearchQuery,
    @Req() request: Request,
  ): Promise<SearchResults> {
    const results = await this.searchService.search(query)
    recordAuditDetail(request, { resultCount: results.total })
    return results
  }
}
