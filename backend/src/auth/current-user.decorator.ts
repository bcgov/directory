import { createParamDecorator, type ExecutionContext } from '@nestjs/common'
import type { SessionUser } from '@directory/shared'
import type { AuthenticatedRequest } from './auth.guard'

/** The caller AuthGuard verified. Use only on routes guarded by AuthGuard. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): SessionUser =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
)
