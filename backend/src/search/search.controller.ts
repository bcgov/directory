import { Controller, Get, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import {
  searchQuerySchema,
  searchResultsSchema,
  type SearchQuery,
  type SearchResults,
} from '@directory/shared'
import { ZodResponse } from '../common/zod/zod-response.interceptor'
import { ZodValidationPipe } from '../common/zod/zod-validation.pipe'
import { SearchService } from './search.service'

@ApiTags('search')
@Controller({ path: 'search', version: '1' })
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  /** Public directory search; no sign-in. */
  @Get()
  @ZodResponse(searchResultsSchema)
  search(
    @Query(new ZodValidationPipe(searchQuerySchema)) query: SearchQuery,
  ): Promise<SearchResults> {
    return this.searchService.search(query)
  }
}
