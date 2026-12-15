import { Controller, Get, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { sessionUserSchema, type SessionUser } from '@directory/shared'
import { AuditAction } from '../access/audit-action.decorator'
import { AuthGuard } from '../auth/auth.guard'
import { CurrentUser } from '../auth/current-user.decorator'
import { ZodResponse } from '../common/zod/zod-response.interceptor'

@ApiTags('me')
@ApiBearerAuth()
@Controller({ path: 'me', version: '1' })
@UseGuards(AuthGuard)
export class MeController {
  /** The signed-in caller, as the API sees them. */
  @Get()
  @AuditAction('ME')
  @ZodResponse(sessionUserSchema)
  getMe(@CurrentUser() user: SessionUser): SessionUser {
    return user
  }
}
