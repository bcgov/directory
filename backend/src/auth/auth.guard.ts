import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common'
import type { Request } from 'express'
import type { SessionUser } from '@directory/shared'
import { InvalidTokenError, TokenVerifierService } from './token-verifier.service'

export type AuthenticatedRequest = Request & { user: SessionUser }

/**
 * Requires a valid bearer token. The directory is public by default, so this
 * guard is applied per controller or route with `@UseGuards(AuthGuard)`, not
 * globally.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly verifier: TokenVerifierService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const header = request.headers.authorization
    const match = header?.match(/^Bearer\s+(\S+)$/i)
    if (!match?.[1]) {
      throw new UnauthorizedException('Sign in to use this endpoint.')
    }
    try {
      request.user = await this.verifier.verify(match[1])
      return true
    } catch (error) {
      if (error instanceof InvalidTokenError) {
        throw new UnauthorizedException('Your session is not valid. Sign in again.')
      }
      throw error
    }
  }
}
