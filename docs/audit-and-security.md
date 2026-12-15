# Audit and security posture

The directory's requirements for access control, anti-harvesting, monitoring, privacy and launch readiness, and the design of the first two pieces: auditing and limiting signed-in users (Phase 1), and public users (Phase 2).

**Status:** requirements agreed. Phase 1 is built:
- the tables: [`V1.4.0__access_audit.sql`](../migrations/sql/V1.4.0__access_audit.sql)
- the backend: `backend/src/access/`
- the shared contract: `shared/src/schemas/access-refusal.ts`
- the frontend: `AccessRefusalNotice`, `content/accessLimits.ts`
- the decision: [ADR 0021](adr/0021-audit-and-session-lookup-limits.md)

Phase 2 (public users) is built too: [ADR 0022](adr/0022-public-sessions-and-client-limits.md), and [Phase 2](#phase-2-public-users) below.

What counts today:
- **Signed in:** no endpoint counts lookups yet. The employee profile endpoint will, when it is built. `GET /api/v1/me` is audited as `ME`, and signed-in searches as `SEARCH`, but neither counts. Ministry list and page requests are audited as `MINISTRY_LIST` and `MINISTRY_VIEW`, which don't count either.
- **Not signed in:** every search counts toward the public session limit. Ministry list and page requests are audited and held to the per-address limits, but don't use the session's lookups.

Related: [ADR 0006](adr/0006-sign-in-and-session-timeout.md) (sign-in, stateless API), [ADR 0009](adr/0009-fail-closed-no-personal-data-in-logs.md) (fail closed, no personal data in logs), [ADR 0010](adr/0010-validate-configuration-at-startup.md) (configuration), [ADR 0014](adr/0014-interface-wording-in-one-place.md) (wording), [ADR 0018](adr/0018-public-identifiers.md) (public ids), [STRA and SoAR guide](stra-soar-devops.md) (CO.8.21 Event logging, CO.12.11 Incident response, CO.14.9 Privacy).

## Requirements

Each requirement has an id so issues, PRs and the STRA can refer to it. **When** says where it lands:

- **Phase 1:** the design in this document.
- **Later:** a planned technical change.
- **Process:** a procedure, role or sign-off rather than code.

Public (anonymous) users are out of scope for Phase 1. Their auditing and limits will be designed separately.

### Access controls

| Id | Requirement | When |
|---|---|---|
| AC-1 | Require authentication using the BC Services Card app to access the employee-level directory. | Later (sign-in exists, [ADR 0006](adr/0006-sign-in-and-session-timeout.md); the employee directory isn't built) |
| AC-2 | Limit the publicly accessible directory to directors and above. | Later |
| AC-3 | Restrict access to employee contact information based on defined permissions. | Later |
| AC-4 | Prevent bulk downloading or exporting of directory information. | Later (no export endpoint exists; Phase 1 limits support it) |
| AC-5 | Prevent automated harvesting and scraping of employee information. | Phase 1 (signed-in users); Phase 2 (public users) |

### Public directory protections

| Id | Requirement | When |
|---|---|---|
| PD-1 | Limit search results to a defined maximum. | Later |
| PD-2 | Require a minimum search length. | Later |
| PD-3 | Prevent enumeration of employee records. | Partly in place: records are identified only by random `public_id` ([ADR 0018](adr/0018-public-identifiers.md)); Later for search |
| PD-4 | Do not expose individual phone numbers, office addresses, or reporting relationships below the director level. | Later (per-audience response mapping, [ADR 0008](adr/0008-explicit-response-mapping.md)) |
| PD-5 | Apply role-based access controls to shared mailbox information. | Later |

### Authenticated directory protections

| Id | Requirement | When |
|---|---|---|
| AD-1 | Apply per-user lookup limits to prevent excessive access. | Phase 1 |
| AD-2 | Establish initial monitoring thresholds of approximately 50 individual profile views per day or 20 per hour. | Phase 1 (recorded and configurable); alert delivery Later |
| AD-3 | Trigger additional authentication challenges and security alerts when thresholds are exceeded. | Phase 1 (challenge: sign in again at the session limit; alerts recorded); SIEM delivery Later |
| AD-4 | Automatically revoke access when suspected harvesting reaches approximately 150 views per day, 500 per week, or confirmed systematic traversal. | Later (thresholds recorded in Phase 1; revocation table and traversal detection Later) |
| AD-5 | Review and adjust thresholds 30 and 90 days after launch. | Process (thresholds are configuration, so adjusting is a config change) |

### Monitoring and incident response

| Id | Requirement | When |
|---|---|---|
| MI-1 | Log directory access and user activity for security monitoring. | Phase 1 |
| MI-2 | Forward relevant security logs to the Cybersecurity SIEM for investigation. | Later |
| MI-3 | Establish automated alerts for suspicious access patterns. | Later (Phase 1 records the events to alert on) |
| MI-4 | Implement automatic access revocation for confirmed or suspected harvesting. | Later |
| MI-5 | Establish documented escalation procedures for security incidents. | Process |
| MI-6 | Maintain records of access revocations, reviews, and appeals. | Later |
| MI-7 | Provide a process for reviewing and appealing revoked access. | Process and Later |
| MI-8 | Establish procedures for suspending the entire directory in response to a confirmed security or employee safety incident. | Process and Later (a suspend switch) |

### Employee privacy and safety

| Id | Requirement | When |
|---|---|---|
| EP-1 | Support confidential exemptions for employees in sensitive roles or facing personal safety risks. | Later |
| EP-2 | Ensure exempt employees cannot be individually identified through the directory. | Later |
| EP-3 | Limit access to sensitive employee information based on approved roles. | Later |
| EP-4 | Establish a confidential process for requesting and managing exemptions. | Process |
| EP-5 | Review employee exemptions annually. | Process |

### Security readiness

| Id | Requirement | When |
|---|---|---|
| SR-1 | Complete security testing before launching the directory. | Process |
| SR-2 | Validate anti-harvesting controls, authentication requirements, monitoring, and access restrictions. | Process |
| SR-3 | Confirm security monitoring and incident response procedures are operational before launch. | Process |
| SR-4 | Complete a documented security readiness assessment and go/no-go decision. | Process |
| SR-5 | Establish clear operational ownership for ongoing security monitoring and incident response. | Process |

## Phase 1: audit and session lookup limits

Phase 1 covers four things for users signed in with BC Services Card or IDIR:

1. An audit row for every request to an audited endpoint, with the user type and the user's identifier.
2. A count of lookups in each SSO session, which refuses further lookups once the session limit is reached.
3. A message in the frontend when that limit is reached.
4. Limits with defaults in code that configuration can override.

### Terms

- **Lookup:** one request that shows a single employee's profile (`PROFILE_VIEW`). Searches are audited but don't count as lookups. Which actions count is a column on the `audit_action` lookup table, not code.
- **Session:** one Keycloak SSO session, identified by the access token's `sid` claim. The standard realm runs Keycloak 26, where every access token carries `sid`; Keycloak 25 removed the duplicate `session_state` claim ([upgrading guide](https://www.keycloak.org/docs/latest/upgrading/)). Refreshing the token keeps the same `sid`. So does signing in again while the Keycloak session is still alive. Only ending the Keycloak session (signing out) and signing in starts a new one. Treat `sid` as an opaque string: since Keycloak 26.5 it is a 24-character base64 value, no longer a UUID. The API stays stateless ([ADR 0006](adr/0006-sign-in-and-session-timeout.md)): it keeps no session store, only these audit rows.
- **Session limit:** the number of lookups allowed in one session. Reaching it is the "additional authentication challenge" of AD-3: to continue, the user signs out and in again, which starts a new session. Every view counts, including a second view of the same profile.
- **Thresholds:** the per-user rolling counts in AD-2 and AD-4 (hour, 24 hours, 7 days). They count across sessions, so signing out and in again can't reset them.

### Tables

```mermaid
erDiagram
    user_type ||--o{ directory_user : "is"
    directory_user ||--o{ user_session : "has"
    directory_user ||--o{ request_audit : "made"
    user_session ||--o{ request_audit : "in"
    audit_action ||--o{ request_audit : "what"
    access_outcome ||--o{ request_audit : "result"
    person |o--o{ request_audit : "profile viewed"
    request_audit ||--o{ access_threshold_event : "crossed by"
    access_threshold ||--o{ access_threshold_event : "which"
    directory_user ||--o{ access_threshold_event : "for"
```

| Table | Holds | Changes |
|---|---|---|
| `user_type` | IDIR, BCSC. PUBLIC is added when public users are designed. | lookup |
| `audit_action` | What a request did: `API_REQUEST` (a guarded route with no more specific action), `ME`, `SEARCH`, `PROFILE_VIEW`, `MINISTRY_LIST`, `MINISTRY_VIEW`; `counts_as_lookup` marks which ones count (only `PROFILE_VIEW`) | lookup |
| `access_outcome` | `ALLOWED`, `LIMIT_REACHED`, `REVOKED`, `DIRECTORY_SUSPENDED`, `ERROR` | lookup |
| `access_threshold` | `SESSION_LOOKUPS`, `ALERT_HOUR`, `ALERT_DAY`, `REVOKE_DAY`, `REVOKE_WEEK` | lookup |
| `directory_user` | One row per person per identity provider: user type and identifier, first and last seen | upserted on each session start |
| `user_session` | One row per SSO session: lookup count, the limit in force when it started, when the limit was reached | counter updated atomically |
| `request_audit` | One row per audited request: who, which session, action, outcome, route, status, profile viewed, result count | **append-only** (a trigger refuses update and delete) |
| `access_threshold_event` | Each time a user crosses a limit or threshold: which one, the value in force, the count that crossed it, when it was alerted | append-only, except `alerted_at` can be set once |

Design choices:

- **Identifiers, not personal details.** `directory_user` stores the user type and the token's `preferred_username` (`SessionUser.userId`, for example `<guid>@bcgovidir`), which is stable per person per provider. It does not store names or emails: the token carries those, and storing them would add personal information without helping detection. An investigator resolves an identifier through the identity provider.
- **No search text, no raw URLs.** `request_audit.route` is the route template (`/api/v1/people/:publicId`), never the URL or query string, in line with [ADR 0009](adr/0009-fail-closed-no-personal-data-in-logs.md). Searches record only how many results they returned.
- **Who looked at whom.** `request_audit.subject_person_id` records the profile viewed. Investigating harvesting and detecting systematic traversal both need it. This makes the audit table itself sensitive; see [Open questions](#open-questions).
- **The same request id everywhere.** `request_audit.request_id` is the id in the application log line and in any error response, so the database, the logs and a user's screenshot all match.
- **Limits recorded with the event.** `user_session.lookup_limit` and `access_threshold_event.threshold` store the value in force at the time. After a 30- or 90-day review changes the configuration (AD-5), history still shows which limit applied.
- **An atomic session counter.** `user_session.lookup_count` is incremented with a single `UPDATE … WHERE lookup_count < lookup_limit RETURNING`. Concurrent requests can't both slip past the limit, and a check constraint keeps the count within the limit. The rolling thresholds are counted from `request_audit` instead, using the `(directory_user_id, occurred_at)` index (an index-only scan).
- **Tamper-resistant audit rows.** Triggers refuse any `UPDATE` or `DELETE` on `request_audit`, and on `access_threshold_event` apart from setting `alerted_at` once. Retention will be handled by dropping whole partitions or by a reviewed job, not by row deletes (see [Open questions](#open-questions)).
- **Schema `directory`, integer ids, `public_id` only where an admin screen will need one** (`directory_user`), as elsewhere ([ADR 0018](adr/0018-public-identifiers.md)).

The full DDL is the migration, [`V1.4.0__access_audit.sql`](../migrations/sql/V1.4.0__access_audit.sql), and the Prisma models are in `backend/prisma/schema.prisma`. The partial indexes and the append-only triggers exist only in the migration.

### Request flow

For every request that `AuthGuard` has signed in (public requests aren't audited yet):

1. **Identify.** Upsert `directory_user` by user type and identifier, and `user_session` by `sid`, in one statement that is safe when a user's first requests arrive together. A new session records the session limit then in force; its `started_at` marks the sign-in, so there is no separate sign-in row.
2. **Check access.** If the directory is suspended or the user's access is revoked (both Later), refuse and audit the outcome.
3. **Count the lookup** (only for actions with `counts_as_lookup`). Increment the session counter atomically. If no row comes back, the limit was already reached: answer 429 `LIMIT_REACHED`. If this lookup reaches the limit, set `limit_reached_at` and record a `SESSION_LOOKUPS` threshold event.
4. **Check the thresholds.** Count the user's allowed lookups in the last hour, 24 hours and 7 days from `request_audit`. Record a threshold event the first time each one is crossed in its window; alerting (Phase 1: a structured log line, without personal data) and revoking (Later) act on those events.
5. **Audit.** Insert the `request_audit` row with the outcome, status and route template before the response is sent. If it can't be written, the request fails instead of returning data unaudited (fail closed, [ADR 0009](adr/0009-fail-closed-no-personal-data-in-logs.md)). A failed request is audited with outcome `ERROR` and its status. A refused lookup is audited as `LIMIT_REACHED` and never reaches the handler. A lookup counts as soon as it is attempted, even if the handler then fails, for example with a 404.

In code:
- **`AccessAuditInterceptor`** (`backend/src/access/`) does all of this. It is the outermost global interceptor, so it also records responses that fail the schema check.
- **`@AuditAction('PROFILE_VIEW')`** names a handler's action. A guarded route without one is audited as `API_REQUEST`.
- **`recordAuditDetail(request, { subjectPersonId })`** lets a handler add the profile it showed, or `resultCount` for a search.
- **`AccessAuditRepository`** writes the rows ([ADR 0007](adr/0007-backend-controller-service-repository.md)).
- **`X-Request-Id`:** every request gets a generated id, which is returned in this header and appears in the log line, the audit row and any refusal.

The token verifier reads `sid` and attaches it to the request next to the `SessionUser`. It isn't added to `SessionUser`, so the `GET /api/v1/me` contract doesn't change. A token without `sid` is refused (401) on every guarded endpoint: a request that can't be tied to a session isn't served (fail closed).

### Configuration: defaults with overrides

Each limit has a default in code. An environment variable overrides it, validated at start-up with the rest of the backend config ([ADR 0010](adr/0010-validate-configuration-at-startup.md)). The backend refuses to start on a value that isn't a positive whole number, or when the ordering rules below are broken.

| Variable | Default | Meaning | Requirement |
|---|---|---|---|
| `ACCESS_SESSION_LOOKUP_LIMIT` | 20 | Lookups per SSO session before the user must sign out and in again. The same for IDIR and BC Services Card. | AD-1, AD-3 |
| `ACCESS_ALERT_LOOKUPS_PER_HOUR` | 20 | Alert threshold, rolling hour | AD-2 |
| `ACCESS_ALERT_LOOKUPS_PER_DAY` | 50 | Alert threshold, rolling 24 hours | AD-2 |
| `ACCESS_REVOKE_LOOKUPS_PER_DAY` | 150 | Revoke threshold, rolling 24 hours | AD-4 |
| `ACCESS_REVOKE_LOOKUPS_PER_WEEK` | 500 | Revoke threshold, rolling 7 days | AD-4 |

Ordering rules:
- Each alert threshold is below the revoke threshold for the same window.
- The hourly alert is no higher than the daily alert.
- The daily revoke threshold is no higher than the weekly one.

A set variable replaces the code default. If IDIR and BC Services Card ever need different limits, add per-type variables then.

The values reach OpenShift as parameters of `backend/openshift.deploy.yml`. `reusable-deploy.yml` sets them from GitHub variables of the same name, per environment or for the repository, so TEST can use small limits for testing without changing PROD. An unset variable arrives as an empty value, which means the code default. The variables are listed in `backend/.env.example` and validated in `backend/src/access/access.config.ts`.

### API contract for refusals

A refused request gets an error body with a fixed code and the request id, defined as a Zod schema in `shared/src/schemas/` and used by both apps ([ADR 0005](adr/0005-shared-zod-schemas.md)):

```ts
export const accessRefusalSchema = z.object({
  code: z.enum(['LIMIT_REACHED', 'CLIENT_LIMIT_REACHED', 'REVOKED', 'DIRECTORY_SUSPENDED']),
  requestId: z.uuid(),
})
```

| Code | Status | Phase |
|---|---|---|
| `LIMIT_REACHED` | 429 Too Many Requests | Phase 1 (signed in); Phase 2 (public session) |
| `CLIENT_LIMIT_REACHED` | 429 Too Many Requests | Phase 2 (per client address) |
| `REVOKED` | 403 Forbidden | Later |
| `DIRECTORY_SUSPENDED` | 503 Service Unavailable | Later |

The response doesn't say what the limit is or how many lookups are left. Publishing the numbers would let an automated harvester run just under them (see [Decisions](#decisions)).

### Frontend messaging

`apiGet` recognises a refusal body and throws `AccessRefusedError`, with the code and request id. `RouteError` matches that error against the shared schema and shows `AccessRefusalNotice`, so any route whose data load is refused gets the message. The wording lives in `frontend/src/content/accessLimits.ts` ([ADR 0014](adr/0014-interface-wording-in-one-place.md)). The notice shows the request id as a reference the user can quote.

The text below is a **draft for UX review**. Approved wording must not change without UX ([AGENTS.md](../AGENTS.md)).

| Code | Heading (draft) | Body (draft) | Action |
|---|---|---|---|
| `LIMIT_REACHED` | Sign in again to keep looking people up | You've viewed the most profiles allowed in one session. Sign out, then sign in again to continue. | **Sign out** |
| `CLIENT_LIMIT_REACHED` | Too many searches from your internet connection | We've had a lot of searches from your internet connection. Please try again later. | none |
| `REVOKED` | Your access to the employee directory is paused | We paused your access because of unusual activity. To ask for a review, contact the directory team. *(The contact is to be decided.)* | none |
| `DIRECTORY_SUSPENDED` | The employee directory is unavailable | The employee directory is temporarily unavailable. Please try again later. | none |

**Sign out** runs the existing sign-out, chained through Siteminder for IDIR ([ADR 0006](adr/0006-sign-in-and-session-timeout.md)), and the user then signs in again from the menu. Signing out is required: a new `sid` only comes from a new Keycloak session, and without one the user would still be at the limit. Whether the identity provider then asks the user to authenticate again, or signs them straight back in, is accepted for now and will be watched after launch.

## Phase 2: public users

Designed and decided in [ADR 0022](adr/0022-public-sessions-and-client-limits.md); covers AC-5 and the session side of PD-3 for people who aren't signed in.

### One endpoint for everyone

Search stays at `GET /api/v1/search`, and the employee directory's public view will follow the same pattern. `OptionalAuthGuard` decides the audience per request:
- **No `Authorization` header:** a public request.
- **A valid token:** a signed-in request, audited under the SSO session (Phase 1). A signed-in search is `SEARCH`, which doesn't count toward the signed-in limit.
- **An invalid token:** 401. It never falls back to public.

The frontend sends the token it already holds on search, but never renews for it (`apiGet(…, { renew: false })`), so frequent searches can't start token renewals. If the stored token has 10 seconds or less left, the search goes out as public.

### Public sessions

Public requests are audited only on handlers marked with `@AuditAction`. Today that is search and the two ministry endpoints (`MINISTRY_LIST`, `MINISTRY_VIEW`); health checks and the API docs aren't audited. For each audited public request, `AccessAuditInterceptor` does the following:

1. **Find the session.** It reads the `__Host-dir_ps` cookie and checks its signature. If the cookie is valid and its `public_session` row exists, it marks the session used.
2. **Count the address.** It counts the request in the address's hourly `requests`. Over the limit, it refuses with 429 `CLIENT_LIMIT_REACHED`.
3. **Start a session** if there is none, counted against the address's hourly `sessions_started`. Over the limit, it refuses with 429 `CLIENT_LIMIT_REACHED`. Otherwise it sets the cookie:
   - a random 128-bit key and its HMAC
   - `HttpOnly; Secure; SameSite=Strict; Path=/`
   - no expiry, so it lasts until the browser closes
4. **Count the lookup** if `audit_action.counts_as_public_lookup` is set. Once the session limit is used, it refuses with 429 `LIMIT_REACHED`.
5. **Audit.** It writes the `request_audit` row with `user_type_code = 'PUBLIC'` and `public_session_id`. That is null when the request was refused before a session could start.

Each count is a single statement. Against PostgreSQL 17, 40 simultaneous new sessions at an allowance of 30 started exactly 30.

### Tables (added to V1.4.0)

| Table or column | What it holds |
|---|---|
| `user_type` row `PUBLIC` | Not signed in |
| `audit_action.counts_as_public_lookup` | Counts toward a public session's limit: `SEARCH` and `PROFILE_VIEW` |
| `access_outcome` row `CLIENT_LIMIT_REACHED` | Refused by a per-address limit |
| `public_session` | One per cookie: session key, client hash, started and last used, lookup count and the limit in force, when the limit was reached |
| `public_client_quota` | Per client hash and hour: sessions started and requests. Only useful for an hour. |
| `request_audit.public_session_id` | The public session. Check constraints keep public rows free of users and signed-in rows free of public sessions. |

### The client address

- **Not stored.** `client_hash` is an HMAC of the address under a key derived from `PUBLIC_SESSION_SECRET` and the UTC date. Hashes for the same address don't match across days, and the address itself is never stored or logged. It is pseudonymous, not anonymous: anyone with the secret can test whether a given address made a given day's requests.
- **The real browser address.** Caddy trusts `X-Forwarded-For` from private ranges only (`trusted_proxies static private_ranges`) and passes `{client_ip}` as `X-Real-IP`. Express trusts only loopback, link-local and private hops (`trust proxy` in `backend/src/app.ts`). A client can't spoof its address: the router appends the real peer, and Express reads from the right, stopping at the first public address.
- **To verify:** that the Gold router's forwarded address reaches the backend unchanged. Check in a PR preview.

### Configuration

| Variable | Default | Meaning |
|---|---|---|
| `ACCESS_PUBLIC_SESSION_LOOKUP_LIMIT` | 20 | Searches and profile views per public session. The same as a signed-in session (`ACCESS_SESSION_LOOKUP_LIMIT`), but a separate variable, so they can be tuned apart. |
| `ACCESS_PUBLIC_CLIENT_SESSIONS_PER_HOUR` | 30 | New public sessions one address may start per hour |
| `ACCESS_PUBLIC_CLIENT_REQUESTS_PER_HOUR` | 1000 | Audited public requests one address may make per hour; high, because offices and mobile carriers share addresses |
| `PUBLIC_SESSION_SECRET` | none | Signs the cookie and keys the address hash. In OpenShift it is generated once by `common/openshift.init.yml` (Secret `<name>-<zone>-public-session`). It is required in production; locally an unset value means a random one per process. |

The `ACCESS_PUBLIC_*` variables work like the Phase 1 ones: optional GitHub variables, validated at start-up. A load test from one address (`common/tests/load`) needs them raised in the environment it runs against.

### Messaging for people not signed in

`AccessRefusalNotice` words public refusals differently, and offers both sign-ins (draft for UX review):

| Code | Heading (draft) | Body (draft) | Action |
|---|---|---|---|
| `LIMIT_REACHED` | Sign in to keep searching | You've done the most searches allowed without signing in. Sign in to continue. | **Log in with BC Services Card app**, **Government employee (IDIR)** |
| `CLIENT_LIMIT_REACHED` | Too many searches from your internet connection | We've had a lot of searches from your internet connection. Try again later, or sign in to continue. | the same two sign-ins |

## Later phases (outline)

These need their own design. Phase 1 is shaped so they can build on it.

- **Public users: what Phase 2 leaves:**
  - PD-1 and PD-2: a result cap and a minimum search length. These are input checks on the search schema.
  - PD-3: detecting enumeration patterns across public sessions.
  - A CAPTCHA before new sessions, if abuse shows up.
- **Revocation, review and appeal (AD-4, MI-4, MI-6, MI-7):**
  - `access_revocation`: user, the threshold event that caused it or the admin who revoked, revoked and restored times and by whom, with at most one active revocation per user.
  - `access_revocation_review`: each review or appeal with its outcome.
  - Step 2 of the request flow refuses a revoked user.
- **Alerts and SIEM forwarding (MI-2, MI-3):** a job sends unsent `access_threshold_event` rows and sets `alerted_at`. What it sends and how depends on the Cybersecurity SIEM's intake.
- **Systematic traversal (AD-4):** detect from `request_audit.subject_person_id` patterns, for example walking every person in one unit or in id order. Needs a definition of "confirmed".
- **Directory suspension (MI-8):** a switch that only named roles can set, checked in step 2, with its own audit trail.
- **Exemptions (EP-1 to EP-5):** an exemption flag on the employee record, filtered in the repository like effective dating ([ADR 0019](adr/0019-effective-dating-no-deletes.md)), so an exempt person never appears in results, counts or "no result" differences.
- **Retention:**
  - Monthly partitions of `request_audit`, dropped when the records schedule allows.
  - Hourly pruning of `public_client_quota`, and of `public_session` rows idle for a day.
  - Public traffic makes both needed before launch ([ADR 0022](adr/0022-public-sessions-and-client-limits.md)).

## Decisions

Agreed on 2026-12-14:

- **Session limit:** 20 lookups per session, the same for IDIR and BC Services Card.
- **Public session limit:** 20 searches per public session, the same as BC Services Card (agreed later on 2026-12-14).
- **Repeat views count:** every profile view counts, including a second view of the same profile.
- **Re-authentication:** at the session limit the user signs out and in again. If the identity provider signs the user straight back in, that's accepted for now and will be watched after launch.
- **Session id:** BC Gov SSO's standard realm issues ordinary Keycloak 26 tokens, which carry `sid`. It's stored as opaque text, and a token without it is refused on audited endpoints.
- **Numbers in messages:** messages don't show the limit or how many lookups are left.

## Open questions

1. **Personal information in the audit.** `directory_user.user_identifier` and `request_audit.subject_person_id` record who looked at whom, which is for the privacy impact assessment (GPD-22). Questions for it:
   - Who may read the audit tables, and is that access itself audited?
   - Do user identifiers go to the SIEM?
   - IP addresses: none are recorded for signed-in users. For public users, only a keyed hash that changes daily is stored (Phase 2). Is that, and the session cookie, acceptable, and what does the privacy notice say?
2. **Retention.** How long are audit rows kept under the records schedule?
3. **Ownership.** Who receives alerts, who decides on revocations and appeals, and who can suspend the directory (SR-5, MI-5)?
4. **Thresholds by role.** Do some approved roles need higher limits, for example HR investigators? That would mean a per-user or per-role override table.
