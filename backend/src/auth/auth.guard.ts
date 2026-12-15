import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common'
import type { Request } from 'express'
import type { SessionUser } from '@directory/shared'
import { InvalidTokenError, TokenVerifierService } from './token-verifier.service'

export type AuthenticatedRequest = Request & { user: SessionUser; ssoSessionId: string }

const bearerToken = (request: Request): string | undefined =>
  request.headers.authorization?.match(/^Bearer\s+(\S+)$/i)?.[1]

/** Verifies the token and attaches the user and SSO session; 401 if the token is not valid. */
async function authenticate(
  verifier: TokenVerifierService,
  request: Request,
  token: string,
): Promise<void> {
  try {
    const { user, ssoSessionId } = await verifier.verify(token)
    const target = request as AuthenticatedRequest
    target.user = user
    target.ssoSessionId = ssoSessionId
  } catch (error) {
    if (error instanceof InvalidTokenError) {
      throw new UnauthorizedException('Your session is not valid. Sign in again.')
    }
    throw error
  }
}

/**
 * Requires a valid bearer token. The directory is public by default, so this
 * guard is applied per controller or route with `@UseGuards(AuthGuard)`, not
 * globally.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly verifier: TokenVerifierService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>()
    const token = bearerToken(request)
    if (!token) throw new UnauthorizedException('Sign in to use this endpoint.')
    await authenticate(this.verifier, request, token)
    return true
  }
}

/**
 * For endpoints that serve everyone (ADR 0022): with no Authorization header
 * the request is public; with one, the token must be valid (401 otherwise,
 * never a silent fall back to public), and the request is signed in.
 */
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(private readonly verifier: TokenVerifierService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>()
    if (request.headers.authorization === undefined) return true
    const token = bearerToken(request)
    if (!token) throw new UnauthorizedException('Your session is not valid. Sign in again.')
    await authenticate(this.verifier, request, token)
    return true
  }
}
