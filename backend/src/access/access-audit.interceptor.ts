import {
  HttpException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common'
import { HTTP_CODE_METADATA } from '@nestjs/common/constants'
import { Reflector } from '@nestjs/core'
import type { Request, Response } from 'express'
import { catchError, from, mergeMap, throwError, type Observable } from 'rxjs'
import type { AccessRefusalCode } from '@directory/shared'
import type { AuthenticatedRequest } from '../auth/auth.guard'
import { requestIdOf } from '../middleware/request-id'
import { ACCESS_CONFIG, type AccessConfig } from './access.config'
import {
  AccessAuditRepository,
  type AccessThresholdCode,
  type AuditRow,
  type LookupCount,
  type PublicSessionRef,
  type SessionRef,
  type ThresholdEvent,
} from './access-audit.repository'
import { AccessRefusedException } from './access-refused.exception'
import { AUDIT_ACTION, type AuditActionCode } from './audit-action.decorator'
import { auditDetailOf } from './audit-detail'
import {
  PUBLIC_SESSION_COOKIE,
  PUBLIC_SESSION_KEYS,
  cookieFrom,
  type PublicSessionKeys,
} from './public-session'

type Base = Omit<AuditRow, 'session' | 'outcome' | 'statusCode'>
type SessionUserType = Parameters<AccessAuditRepository['identify']>[0]

interface Admitted {
  session: SessionRef | PublicSessionRef
  /** A signed-in lookup, with the session counter after it: thresholds are checked after the audit row. */
  signedInLookup?: { session: SessionRef; lookup: LookupCount }
}

/** Route template, never the URL: no ids or query strings in the audit (ADR 0009). */
const routeOf = (request: Request): string => {
  const path = (request.route as { path?: unknown } | undefined)?.path
  return typeof path === 'string' ? `${request.baseUrl ?? ''}${path}` : 'unmatched'
}

/** The client address as Express resolved it through the trusted proxies (app.ts). */
const clientAddressOf = (request: Request): string =>
  request.ip ?? request.socket?.remoteAddress ?? 'unknown'

/**
 * Audits directory requests and enforces the lookup limits
 * (docs/audit-and-security.md):
 * - Signed in (AuthGuard or OptionalAuthGuard set the user): every request,
 *   counted per SSO session (ADR 0021).
 * - Not signed in: requests to handlers marked with @AuditAction, counted per
 *   public session cookie and per client address (ADR 0022). Other public
 *   requests (health, docs) pass through untouched.
 *
 * Fails closed: a request that can't be counted or audited is not served.
 * Registered first among the global interceptors, so it is outermost and
 * also records failures from the response schema check.
 */
@Injectable()
export class AccessAuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger('ACCESS')

  constructor(
    private readonly reflector: Reflector,
    private readonly repository: AccessAuditRepository,
    @Inject(ACCESS_CONFIG) private readonly config: AccessConfig,
    @Inject(PUBLIC_SESSION_KEYS) private readonly keys: PublicSessionKeys,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle()
    const http = context.switchToHttp()
    const request = http.getRequest<Request & Partial<AuthenticatedRequest>>()
    const { user, ssoSessionId } = request
    const action = this.reflector.getAllAndOverride<AuditActionCode | undefined>(AUDIT_ACTION, [
      context.getHandler(),
      context.getClass(),
    ])
    const signedIn = user !== undefined && ssoSessionId !== undefined
    if (!signedIn && action === undefined) return next.handle()

    const requestId = requestIdOf(request)
    if (!requestId) {
      this.logger.error('No request id on an audited request; RequestIdMiddleware is not applied.')
      throw new InternalServerErrorException()
    }
    const base: Base = {
      requestId,
      userTypeCode: signedIn ? user.identityProvider : 'PUBLIC',
      action: action ?? 'API_REQUEST',
      httpMethod: request.method,
      route: routeOf(request),
    }
    const admit = signedIn
      ? this.admitSignedIn(base, user.userId, ssoSessionId)
      : this.admitPublic(base, request, http.getResponse<Response>())

    return from(admit).pipe(
      mergeMap((admitted) =>
        next.handle().pipe(
          // Handler errors are audited here; errors from writing the success row are not re-audited.
          catchError((error: unknown) =>
            from(this.auditError(base, admitted.session, request, error)).pipe(
              mergeMap(() => throwError(() => error)),
            ),
          ),
          mergeMap(async (body: unknown) => {
            const statusCode = this.successStatus(context, request.method)
            const auditId = await this.repository.insertAudit({
              ...base,
              ...auditDetailOf(request),
              session: admitted.session,
              outcome: 'ALLOWED',
              statusCode,
            })
            if (admitted.signedInLookup) {
              await this.checkThresholds(base, admitted.signedInLookup, auditId)
            }
            return body
          }),
        ),
      ),
    )
  }

  /** Identifies the user and SSO session, and counts a lookup; refuses once the session limit is reached. */
  private async admitSignedIn(
    base: Base,
    userIdentifier: string,
    ssoSessionId: string,
  ): Promise<Admitted> {
    const session = await this.repository.identify(
      base.userTypeCode as SessionUserType,
      userIdentifier,
      ssoSessionId,
      this.config.sessionLookupLimit,
    )
    if (!(await this.repository.countsAsLookup(base.action, 'signed-in'))) return { session }

    const lookup = await this.repository.countLookup(session.userSessionId)
    if (!lookup) return this.refuse(base, session, 'LIMIT_REACHED')
    return { session, signedInLookup: { session, lookup } }
  }

  /**
   * Finds or starts the public session from its cookie, counts the request
   * against the client address, and counts a lookup against the session.
   * A cookie that is missing, forged or unknown starts a new session, which
   * the client's hourly session allowance limits.
   */
  private async admitPublic(base: Base, request: Request, response: Response): Promise<Admitted> {
    const clientHash = this.keys.clientHash(clientAddressOf(request))
    const sessionKey = this.keys.sessionKeyOf(
      cookieFrom(request.headers.cookie, PUBLIC_SESSION_COOKIE),
    )
    let publicSessionId = sessionKey
      ? await this.repository.touchPublicSession(sessionKey)
      : undefined

    const { publicClientRequestsPerHour, publicClientSessionsPerHour } = this.config
    if (!(await this.repository.countClientRequest(clientHash, publicClientRequestsPerHour))) {
      return this.refuse(base, { publicSessionId: publicSessionId ?? null }, 'CLIENT_LIMIT_REACHED')
    }

    if (publicSessionId === undefined) {
      const fresh = this.keys.newSession()
      publicSessionId = await this.repository.startPublicSession(
        fresh.sessionKey,
        clientHash,
        this.config.publicSessionLookupLimit,
        publicClientSessionsPerHour,
      )
      if (publicSessionId === undefined) {
        return this.refuse(base, { publicSessionId: null }, 'CLIENT_LIMIT_REACHED')
      }
      // A browser session cookie (no expiry). __Host-: Secure, Path=/, no Domain.
      response.cookie(PUBLIC_SESSION_COOKIE, fresh.cookieValue, {
        httpOnly: true,
        secure: true,
        sameSite: 'strict',
        path: '/',
      })
    }

    const session: PublicSessionRef = { publicSessionId }
    if (await this.repository.countsAsLookup(base.action, 'public')) {
      const lookup = await this.repository.countPublicLookup(publicSessionId)
      if (!lookup) return this.refuse(base, session, 'LIMIT_REACHED')
    }
    return { session }
  }

  /** Audits a refusal, then throws it. The handler never runs. */
  private async refuse(
    base: Base,
    session: SessionRef | PublicSessionRef,
    code: AccessRefusalCode,
  ): Promise<never> {
    const refusal = new AccessRefusedException(code, base.requestId)
    await this.repository.insertAudit({
      ...base,
      session,
      outcome: code,
      statusCode: refusal.getStatus(),
    })
    throw refusal
  }

  private async auditError(
    base: Base,
    session: SessionRef | PublicSessionRef,
    request: Request,
    error: unknown,
  ) {
    const statusCode = error instanceof HttpException ? error.getStatus() : 500
    try {
      await this.repository.insertAudit({
        ...base,
        ...auditDetailOf(request),
        session,
        outcome: 'ERROR',
        statusCode,
      })
    } catch (auditError) {
      // The request is already failing; keep its error, and say the audit row is missing.
      const name = auditError instanceof Error ? auditError.name : 'unknown'
      this.logger.error(`Audit row not written for failed request ${base.requestId}: ${name}`)
    }
  }

  /** Records each limit or threshold this lookup crossed. The log line names no user (ADR 0009). */
  private async checkThresholds(
    base: Base,
    { session, lookup }: NonNullable<Admitted['signedInLookup']>,
    requestAuditId: bigint,
  ) {
    const crossed: Omit<ThresholdEvent, 'session' | 'requestAuditId'>[] = []
    if (lookup.lookupCount === lookup.lookupLimit) {
      crossed.push({
        code: 'SESSION_LOOKUPS',
        threshold: lookup.lookupLimit,
        observedCount: lookup.lookupCount,
        window: null,
      })
    }

    const counts = await this.repository.lookupCounts(session.directoryUserId)
    const checks: [AccessThresholdCode, number, number, ThresholdEvent['window']][] = [
      ['ALERT_HOUR', counts.hour, this.config.alertLookupsPerHour, '1 hour'],
      ['ALERT_DAY', counts.day, this.config.alertLookupsPerDay, '24 hours'],
      ['REVOKE_DAY', counts.day, this.config.revokeLookupsPerDay, '24 hours'],
      ['REVOKE_WEEK', counts.week, this.config.revokeLookupsPerWeek, '7 days'],
    ]
    for (const [code, observedCount, threshold, window] of checks) {
      if (observedCount >= threshold) crossed.push({ code, threshold, observedCount, window })
    }

    for (const event of crossed) {
      const eventId = await this.repository.recordThresholdEvent({
        ...event,
        session,
        requestAuditId,
      })
      if (eventId !== undefined) {
        const { code, threshold, observedCount } = event
        this.logger.warn(
          `Access threshold crossed: ${code} threshold=${threshold} observed=${observedCount} event=${eventId} request=${base.requestId}`,
        )
      }
    }
  }

  private successStatus(context: ExecutionContext, method: string): number {
    const declared = this.reflector.get<number | undefined>(
      HTTP_CODE_METADATA,
      context.getHandler(),
    )
    return declared ?? (method === 'POST' ? 201 : 200)
  }
}
