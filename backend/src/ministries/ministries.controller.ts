import { Controller, Get, Param, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import {
  ministryListSchema,
  ministryPageSchema,
  ministryParamsSchema,
  type MinistryList,
  type MinistryPage,
  type MinistryParams,
} from '@directory/shared'
import { AuditAction } from '../access/audit-action.decorator'
import { OptionalAuthGuard } from '../auth/auth.guard'
import { ZodResponse } from '../common/zod/zod-response.interceptor'
import { ZodValidationPipe } from '../common/zod/zod-validation.pipe'
import { MinistriesService } from './ministries.service'

/**
 * Browse ministries and the ministry page, for everyone (ADR 0022). Neither request counts
 * toward a public session's lookups, but both are audited and held to the per-address limits.
 */
@ApiTags('ministries')
@Controller({ path: 'ministries', version: '1' })
export class MinistriesController {
  constructor(private readonly ministriesService: MinistriesService) {}

  @Get()
  @ApiBearerAuth()
  @UseGuards(OptionalAuthGuard)
  @AuditAction('MINISTRY_LIST')
  @ZodResponse(ministryListSchema)
  list(): Promise<MinistryList> {
    return this.ministriesService.list()
  }

  @Get(':publicId')
  @ApiBearerAuth()
  @UseGuards(OptionalAuthGuard)
  @AuditAction('MINISTRY_VIEW')
  @ZodResponse(ministryPageSchema)
  findOne(
    @Param(new ZodValidationPipe(ministryParamsSchema)) { publicId }: MinistryParams,
  ): Promise<MinistryPage> {
    return this.ministriesService.findOne(publicId)
  }
}
