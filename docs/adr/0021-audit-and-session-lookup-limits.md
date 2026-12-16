# ADR 0021: Audit Signed-In Requests and Limit Lookups per SSO Session

- **Status:** Accepted
- **Date:** 2026-12-16
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [Audit and security posture](../audit-and-security.md) (requirements AD-1 to AD-5, MI-1), [`migrations/sql/V1.4.0__access_audit.sql`](../../migrations/sql/V1.4.0__access_audit.sql), [`migrations/sql/V1.6.0__ministry_audit_actions.sql`](../../migrations/sql/V1.6.0__ministry_audit_actions.sql), `backend/src/access/`, [ADR 0006](0006-sign-in-and-session-timeout.md), [ADR 0009](0009-fail-closed-no-personal-data-in-logs.md), [ADR 0010](0010-validate-configuration-at-startup.md), [ADR 0022](0022-public-sessions-and-client-limits.md)

## Context

The employee directory must log who looks up whom, limit how many profiles one user can view, and raise alerts and later revoke access when someone looks like a harvester. The thresholds are about 20 views an hour or 50 a day for alerts, and 150 a day or 500 a week for revocation. They are to be reviewed 30 and 90 days after launch.

The API is stateless ([ADR 0006](0006-sign-in-and-session-timeout.md)): it verifies tokens locally and keeps no session store. Logs must carry no personal data ([ADR 0009](0009-fail-closed-no-personal-data-in-logs.md)). BC Gov SSO's standard realm runs Keycloak 26, whose access tokens carry the SSO session id as `sid`. Token refresh keeps the same `sid`; only signing out and in starts a new one.

## Decision

The backend audits every request that `AuthGuard` or `OptionalAuthGuard` signs in, in the database rather than the logs, and limits profile lookups per Keycloak SSO session.

- **Tables (V1.4.0).** Lookup tables `user_type`, `audit_action`, `access_outcome` and `access_threshold`, plus:
  - `directory_user`: user type and the token's `preferred_username` (`sub` if it has none); no names or emails.
  - `user_session`: one row per user and `sid`, with an atomic lookup counter and the limit in force when the session started.
  - `request_audit`: append-only; route template, outcome, status, the profile viewed, and a search's total match count, across all pages.
  - `access_threshold_event`: append-only, except `alerted_at` may be set once.
- **One global interceptor** (`AccessAuditInterceptor`, outermost) identifies the user and session, counts lookups, refuses with 429 `LIMIT_REACHED` once the session limit is used, writes the audit row before the response goes out, and records when a user crosses an alert or revoke threshold.
  - Which actions count is the `audit_action.counts_as_lookup` column: today only `PROFILE_VIEW`. Handlers name their action with `@AuditAction`, and a new action is a new row, added by a migration (V1.6.0 added `MINISTRY_LIST` and `MINISTRY_VIEW`, which don't count).
  - A token without `sid` is rejected by the token verifier, so the guard answers 401 before the interceptor runs.
  - If the audit row can't be written, the request fails.
- **Limits are configuration.** Each has a default in `access.config.ts` (session 20, alerts 20 per hour and 50 per day, revoke 150 per day and 500 per week). An `ACCESS_*` environment variable, set from an optional GitHub variable, overrides it, and the backend validates the values at start-up.
- **Refusals** use the shared `accessRefusalSchema` (`{ code, requestId }`), never state a limit, and are explained by `AccessRefusalNotice`. At the session limit it offers sign-out, because a new `sid` only comes from a new SSO session. `REVOKED` (403) and `DIRECTORY_SUSPENDED` (503) are reserved in the schema; nothing returns them until revocation and suspension are built.
- Every request gets a generated `X-Request-Id`, which appears in the log line, the audit row and any refusal.

## Options considered

### Option 1: Audit tables in PostgreSQL, counters per SSO session (chosen)

- Pros: Exact, queryable history for investigations, revocation and appeals. An atomic counter can't be raced past. Works across backend replicas with no shared cache. Thresholds recorded with the value in force.
- Cons: A write on every signed-in request. The audit table holds personal information (who viewed whom), so it needs access controls and a retention rule.

### Option 2: Structured log lines only, with counting in the SIEM

- Pros: No schema; the SIEM does the analysis.
- Cons: The API can't enforce a limit on its own. ADR 0009 keeps identifiers out of logs. Log retention and delivery are outside the team's control.

### Option 3: In-memory or Redis rate limiting

- Pros: Fast; a common pattern.
- Cons: No durable record for investigations or appeals. In-memory counters are per replica. Redis is a new component to run and secure.

## Consequences

- **Positive:** Lookup limits and monitoring exist before any employee profile is served. Thresholds can be tuned per environment without a code change. Each refusal can be traced through its request id.
- **Negative:** Every signed-in request writes to the database, and fails if it can't. Audit rows are personal information, pending the privacy impact assessment (GPD-22). Public users are covered separately, by [ADR 0022](0022-public-sessions-and-client-limits.md).
- **Follow-up work:**
  - The profile endpoint uses `@AuditAction('PROFILE_VIEW')` and `recordAuditDetail`.
  - Alert delivery to the SIEM.
  - Revocation, review and appeals.
  - Directory suspension.
  - Retention (partitioning `request_audit`).
  - Decide whether failed lookups count toward the alert and revoke thresholds (GPD-57). Today a lookup uses the session's allowance when it is attempted, but only served lookups count toward the thresholds.
