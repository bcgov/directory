import { Injectable } from '@nestjs/common'
import type { AccessRefusalCode, IdentityProvider } from '@directory/shared'
import { PrismaService } from '../prisma.service'
import type { AuditActionCode } from './audit-action.decorator'

export type AccessOutcomeCode = 'ALLOWED' | 'ERROR' | AccessRefusalCode

export type AccessThresholdCode =
  'SESSION_LOOKUPS' | 'ALERT_HOUR' | 'ALERT_DAY' | 'REVOKE_DAY' | 'REVOKE_WEEK'

export interface SessionRef {
  directoryUserId: number
  userSessionId: bigint
}

/** A public session; null when the request was refused before one could start. */
export interface PublicSessionRef {
  publicSessionId: bigint | null
}

export type UserTypeCode = IdentityProvider | 'PUBLIC'

type LookupActions = Map<string, { signedIn: boolean; public: boolean }>

/** Who the audience is for counting purposes. */
export type Audience = 'signed-in' | 'public'

export interface LookupCount {
  lookupCount: number
  lookupLimit: number
}

export interface AuditRow {
  requestId: string
  userTypeCode: UserTypeCode
  session: SessionRef | PublicSessionRef
  action: AuditActionCode
  outcome: AccessOutcomeCode
  httpMethod: string
  route: string
  statusCode: number
  subjectPersonId?: number
  resultCount?: number
}

export interface LookupCounts {
  hour: number
  day: number
  week: number
}

export interface ThresholdEvent {
  session: SessionRef
  requestAuditId: bigint
  code: AccessThresholdCode
  threshold: number
  observedCount: number
  /** One event per user per threshold within this window; null records it unconditionally. */
  window: '1 hour' | '24 hours' | '7 days' | null
}

/**
 * Writes the audit tables from V1.4.0 (ADR 0021, ADR 0022). Raw SQL where it matters: the session
 * counter must increment and check its limit in one statement, and the user
 * and session upserts must not race when a user's first requests arrive together.
 * Every value is a bound parameter, so the Prisma query log shows none of them.
 */
@Injectable()
export class AccessAuditRepository {
  private lookupActions?: Promise<LookupActions>

  constructor(private readonly prisma: PrismaService) {}

  /** Whether an action counts toward the audience's limits. Throws on a code the table doesn't have. */
  async countsAsLookup(action: AuditActionCode, audience: Audience): Promise<boolean> {
    const pending = (this.lookupActions ??= this.loadLookupActions())
    let actions: LookupActions
    try {
      actions = await pending
    } catch (error) {
      // Drop only the load that failed: a retry may already have replaced it.
      if (this.lookupActions === pending) this.lookupActions = undefined
      throw error
    }
    const counts = actions.get(action)
    if (counts === undefined) throw new Error(`Audit action ${action} is not in audit_action.`)
    return audience === 'public' ? counts.public : counts.signedIn
  }

  private async loadLookupActions(): Promise<LookupActions> {
    const rows = await this.prisma.auditAction.findMany({
      select: { code: true, countsAsLookup: true, countsAsPublicLookup: true },
    })
    return new Map(
      rows.map((row) => [
        row.code,
        { signedIn: row.countsAsLookup, public: row.countsAsPublicLookup },
      ]),
    )
  }

  /** Upserts the user and the SSO session; a new session records the limit in force now. */
  async identify(
    userTypeCode: IdentityProvider,
    userIdentifier: string,
    ssoSessionId: string,
    lookupLimit: number,
  ): Promise<SessionRef> {
    const [row] = await this.prisma.$queryRaw<{ directory_user_id: number; id: bigint }[]>`
      WITH found_user AS (
        INSERT INTO directory.directory_user (user_type_code, user_identifier)
        VALUES (${userTypeCode}, ${userIdentifier})
        ON CONFLICT (user_type_code, user_identifier)
          DO UPDATE SET last_seen_at = CURRENT_TIMESTAMP(3), updated_at = CURRENT_TIMESTAMP(3)
        RETURNING id
      )
      INSERT INTO directory.user_session (directory_user_id, sso_session_id, lookup_limit)
      SELECT id, ${ssoSessionId}, ${lookupLimit} FROM found_user
      ON CONFLICT (directory_user_id, sso_session_id)
        DO UPDATE SET last_request_at = CURRENT_TIMESTAMP(3), updated_at = CURRENT_TIMESTAMP(3)
      RETURNING directory_user_id, id`
    if (!row) throw new Error('Session upsert returned no row.')
    return { directoryUserId: row.directory_user_id, userSessionId: row.id }
  }

  /**
   * Counts one lookup against the session, in one statement. Returns the new
   * count, or undefined when the session's limit was already reached.
   */
  async countLookup(userSessionId: bigint): Promise<LookupCount | undefined> {
    const [row] = await this.prisma.$queryRaw<{ lookup_count: number; lookup_limit: number }[]>`
      UPDATE directory.user_session
         SET lookup_count = lookup_count + 1,
             limit_reached_at = CASE WHEN lookup_count + 1 = lookup_limit
                                     THEN CURRENT_TIMESTAMP(3) ELSE limit_reached_at END,
             updated_at = CURRENT_TIMESTAMP(3)
       WHERE id = ${userSessionId} AND lookup_count < lookup_limit
      RETURNING lookup_count, lookup_limit`
    return row && { lookupCount: row.lookup_count, lookupLimit: row.lookup_limit }
  }

  async insertAudit(row: AuditRow): Promise<bigint> {
    const { session } = row
    const user = 'publicSessionId' in session ? undefined : session
    const publicSessionId = 'publicSessionId' in session ? session.publicSessionId : null
    const [inserted] = await this.prisma.$queryRaw<{ id: bigint }[]>`
      INSERT INTO directory.request_audit (
        request_id, user_type_code, directory_user_id, user_session_id, public_session_id,
        audit_action_code, access_outcome_code, http_method, route, status_code,
        subject_person_id, result_count)
      VALUES (
        ${row.requestId}::uuid, ${row.userTypeCode}, ${user?.directoryUserId ?? null},
        ${user?.userSessionId ?? null}, ${publicSessionId}, ${row.action}, ${row.outcome},
        ${row.httpMethod}, ${row.route}, ${row.statusCode}, ${row.subjectPersonId ?? null},
        ${row.resultCount ?? null})
      RETURNING id`
    if (!inserted) throw new Error('Audit insert returned no row.')
    return inserted.id
  }

  /** The public session with this key, marked as used now; undefined if there is none. */
  async touchPublicSession(sessionKey: string): Promise<bigint | undefined> {
    const [row] = await this.prisma.$queryRaw<{ id: bigint }[]>`
      UPDATE directory.public_session
         SET last_request_at = CURRENT_TIMESTAMP(3), updated_at = CURRENT_TIMESTAMP(3)
       WHERE session_key = ${sessionKey}
      RETURNING id`
    return row?.id
  }

  /**
   * Starts a public session, if the client hasn't started its hourly allowance
   * of sessions already. Counting and inserting are one statement, so
   * simultaneous requests can't exceed the allowance. Undefined when refused.
   */
  async startPublicSession(
    sessionKey: string,
    clientHash: string,
    lookupLimit: number,
    sessionsPerHour: number,
  ): Promise<bigint | undefined> {
    const [row] = await this.prisma.$queryRaw<{ id: bigint }[]>`
      WITH allowed AS (
        INSERT INTO directory.public_client_quota AS q (client_hash, window_start, sessions_started)
        VALUES (${clientHash}, date_trunc('hour', CURRENT_TIMESTAMP), 1)
        ON CONFLICT (client_hash, window_start)
          DO UPDATE SET sessions_started = q.sessions_started + 1
          WHERE q.sessions_started < ${sessionsPerHour}
        RETURNING 1
      )
      INSERT INTO directory.public_session (session_key, client_hash, lookup_limit)
      SELECT ${sessionKey}, ${clientHash}, ${lookupLimit} FROM allowed
      RETURNING id`
    return row?.id
  }

  /** Counts one audited public request from the client. False once its hourly allowance is used. */
  async countClientRequest(clientHash: string, requestsPerHour: number): Promise<boolean> {
    const rows = await this.prisma.$queryRaw<unknown[]>`
      INSERT INTO directory.public_client_quota AS q (client_hash, window_start, requests)
      VALUES (${clientHash}, date_trunc('hour', CURRENT_TIMESTAMP), 1)
      ON CONFLICT (client_hash, window_start)
        DO UPDATE SET requests = q.requests + 1
        WHERE q.requests < ${requestsPerHour}
      RETURNING 1`
    return rows.length > 0
  }

  /** Counts one lookup against a public session, like countLookup. */
  async countPublicLookup(publicSessionId: bigint): Promise<LookupCount | undefined> {
    const [row] = await this.prisma.$queryRaw<{ lookup_count: number; lookup_limit: number }[]>`
      UPDATE directory.public_session
         SET lookup_count = lookup_count + 1,
             limit_reached_at = CASE WHEN lookup_count + 1 = lookup_limit
                                     THEN CURRENT_TIMESTAMP(3) ELSE limit_reached_at END,
             updated_at = CURRENT_TIMESTAMP(3)
       WHERE id = ${publicSessionId} AND lookup_count < lookup_limit
      RETURNING lookup_count, lookup_limit`
    return row && { lookupCount: row.lookup_count, lookupLimit: row.lookup_limit }
  }

  /** The user's allowed lookups in the rolling hour, 24 hours and 7 days. */
  async lookupCounts(directoryUserId: number): Promise<LookupCounts> {
    const [row] = await this.prisma.$queryRaw<{ hour: bigint; day: bigint; week: bigint }[]>`
      SELECT count(*) FILTER (WHERE ra.occurred_at > CURRENT_TIMESTAMP - interval '1 hour') AS hour,
             count(*) FILTER (WHERE ra.occurred_at > CURRENT_TIMESTAMP - interval '24 hours') AS day,
             count(*) AS week
        FROM directory.request_audit ra
        JOIN directory.audit_action aa ON aa.code = ra.audit_action_code
       WHERE ra.directory_user_id = ${directoryUserId}
         AND aa.counts_as_lookup
         AND ra.access_outcome_code = 'ALLOWED'
         AND ra.occurred_at > CURRENT_TIMESTAMP - interval '7 days'`
    return {
      hour: Number(row?.hour ?? 0),
      day: Number(row?.day ?? 0),
      week: Number(row?.week ?? 0),
    }
  }

  /** Records a crossed threshold, once per user per window. Returns the event id, or undefined if already recorded. */
  async recordThresholdEvent(event: ThresholdEvent): Promise<bigint | undefined> {
    const { session, window } = event
    const [row] = await this.prisma.$queryRaw<{ id: bigint }[]>`
      INSERT INTO directory.access_threshold_event (
        directory_user_id, user_session_id, request_audit_id, access_threshold_code,
        threshold, observed_count)
      SELECT ${session.directoryUserId}, ${session.userSessionId}, ${event.requestAuditId},
             ${event.code}, ${event.threshold}, ${event.observedCount}
       WHERE ${window}::interval IS NULL OR NOT EXISTS (
             SELECT 1 FROM directory.access_threshold_event e
              WHERE e.directory_user_id = ${session.directoryUserId}
                AND e.access_threshold_code = ${event.code}
                AND e.occurred_at > CURRENT_TIMESTAMP - ${window}::interval)
      RETURNING id`
    return row?.id
  }
}
