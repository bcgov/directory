# ADR 0022: Public Sessions by API Cookie, with Per-Client Limits

- **Status:** Accepted
- **Date:** 2026-12-16
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [Audit and security posture](../audit-and-security.md#phase-2-public-users) (requirements AC-5, PD-3), [`migrations/sql/V1.4.0__access_audit.sql`](../../migrations/sql/V1.4.0__access_audit.sql), [`migrations/sql/V1.6.0__ministry_audit_actions.sql`](../../migrations/sql/V1.6.0__ministry_audit_actions.sql), [ADR 0021](0021-audit-and-session-lookup-limits.md), [ADR 0006](0006-sign-in-and-session-timeout.md), [ADR 0009](0009-fail-closed-no-personal-data-in-logs.md), [ADR 0008](0008-explicit-response-mapping.md)

## Context

[ADR 0021](0021-audit-and-session-lookup-limits.md) audits signed-in users and limits their lookups per Keycloak SSO session. Most directory traffic is public: nobody signs in to search for a program, and the employee directory will have a public view as well (directors and above, AC-2). Harvesting protection (AC-5, and PD-3 for a single session) has to cover those users too, but they have no token, no `sid` and no identity.

The constraints:
- The API is stateless ([ADR 0006](0006-sign-in-and-session-timeout.md)) and runs as several replicas.
- Browsers reach it only through Caddy, on the same origin as the site.
- Many legitimate users share one address: an office network or a mobile carrier.
- A harvester can drop cookies or change address.
- IP addresses are personal information under FOIPPA.

Search was public-only, and the frontend sent it without a token so that frequent searches couldn't start token renewals.

## Decision

Search, the ministry list and the ministry page (and later the public employee view) are each **one endpoint for everyone**. The audience is decided per request, and public users get **a session the API issues as a cookie**, backed by **per-address limits**.

- **One endpoint, optional sign-in.** `OptionalAuthGuard`: no `Authorization` header means a public request; a header must hold a valid token (401 otherwise, never a silent fall back to public). The frontend sends the token it already holds on these requests but never renews for them (`apiGet(…, { renew: false })`); it omits one that has 10 seconds or less left, has no known expiry or can't be read, and that request is audited and limited as public. So signed-in users are audited under their SSO session and aren't held to public limits. Today that leaves a signed-in search or ministry request under none of the application's lookup or address limits: neither is a signed-in lookup ([ADR 0021](0021-audit-and-session-lookup-limits.md)), and the address limits count public requests only. Public responses will drop fields per audience when there are any to drop (PD-4, [ADR 0008](0008-explicit-response-mapping.md)).
- **The public session cookie.**
  - **Created:** on an audited public request whose cookie is missing, has a bad signature, or names a session the database doesn't have, if the address's hourly allowances permit. Each new session uses one of the address's hourly sessions. A refusal can come before any session or cookie exists.
  - **Format:** `__Host-dir_ps`, holding a random 128-bit key and its HMAC-SHA256.
  - **Attributes:** `HttpOnly; Secure; SameSite=Strict; Path=/`, with no expiry, so it ends when the browser closes.
  - **Server side:** a `public_session` row holds the lookup counter and the limit in force, like `user_session`. Page scripts never see the cookie, and the frontend does nothing to manage it.
- **Per-address limits.** For each client address there is an allowance of new sessions and of audited requests in each clock hour (`public_client_quota`; fixed windows, not a rolling hour), each counted in a single statement. A counter stops rising once its allowance is used. They stop cookie-dropping bots, while staying high enough for a shared office address.
- **The address is never stored in the database.**
  - Only a keyed hash is kept: HMAC of the address, under a key derived from the secret and the UTC date, so hashes can't be linked across days.
  - It is pseudonymous, not anonymous: anyone holding the secret can recompute it.
  - The backend doesn't log it. Caddy's access log and the WAF's log of flagged requests can still record it, until the privacy impact assessment (GPD-22) decides.
  - Express trusts `X-Forwarded-For` hops from loopback, link-local and private addresses only (Caddy, the OpenShift router), and Caddy trusts private ranges only, so the address should be the browser's and not one a client can set through the header. That is still to be confirmed on Gold (see Follow-up work).
- **Signing secret.**
  - In OpenShift, `PUBLIC_SESSION_SECRET` is generated once per deployment zone (TEST, PROD and each PR preview) by `common/openshift.init.yml` (Secret `<name>-<zone>-public-session`), so there's no GitHub secret to manage.
  - It is required when `NODE_ENV` is `production`, which the backend image sets, so in every deployed environment, and must be at least 32 characters. Elsewhere, if it is unset, a random secret per process is used.
- **What counts.**
  - Public requests are audited only on handlers marked with `@AuditAction`.
  - `audit_action.counts_as_public_lookup` decides what counts toward the public session limit: today `SEARCH` and `PROFILE_VIEW`.
  - The ministry list and page (`MINISTRY_LIST`, `MINISTRY_VIEW`, added in V1.6.0) are audited and use the address's hourly requests, but don't count toward the session limit. Search cards and ministry pages show ministers' and deputies' names, which are public, and use no profile lookups.
- **Refusals.**
  - The public session limit reuses `LIMIT_REACHED`.
  - The per-address limits use a new code, `CLIENT_LIMIT_REACHED`; both are 429.
  - The notice offers sign-in to someone signed out.
- **Defaults** (each an `ACCESS_PUBLIC_*` variable, validated at start-up):
  - 20 lookups per public session, the same as a signed-in session
  - 30 new sessions per address per hour
  - 1,000 audited requests per address per hour

## Options considered

### Option 1: Signed HttpOnly cookie from the API, plus per-address limits (chosen)

- Pros:
  - Same-origin, so there's no CORS work.
  - The browser sends it automatically, and scripts can't read it.
  - The signature stops invented session keys.
  - A per-session limit is friendly to people on shared addresses, while the address limits catch clients that ignore cookies.
- Cons:
  - Adds a cookie to a cookie-free API, and a second way of identifying a session next to bearer tokens.
  - Needs a signing secret.
  - Bots that keep cookies get a full session each, up to the address limits.

### Option 2: Limit by IP address only

- Pros: No cookie and no session table.
- Cons:
  - A whole office or mobile carrier shares one budget, so either the limit is too loose for harvesting or too tight for an office.
  - A harvester spreading requests across addresses isn't slowed.

### Option 3: A token in `sessionStorage`, sent as a header

- Pros: No cookie.
- Cons:
  - The frontend must create, store, renew and attach it.
  - Page scripts can read it.
  - It protects no better than the cookie: a bot drops either.

### Option 4: Separate public and signed-in endpoints

- Pros: Each has one audience, which makes edge caching of public results simple.
- Cons:
  - Two queries that drift apart.
  - Twice the surface to protect from enumeration.
  - Signed-in users using the public page would still need handling.

## Consequences

- **Positive:**
  - Public use is audited and limited before any individual employee profile is public.
  - "Sign in for more" is true, because signed-in searches run under the sign-in session.
  - Thresholds are configuration.
- **Negative:**
  - Every audited public request writes an audit row, even one that is refused. A served one also updates the session row and the address's hourly counter, and a search the session's lookup counter. So the write load grows with public traffic. Partitioning `request_audit` and pruning `public_client_quota` are needed before launch, not later.
  - The client hash and the cookie are personal information to cover in the privacy impact assessment (GPD-22) and the privacy notice.
  - Load tests from one address hit the limits unless the environment raises them.
- **Follow-up work:**
  - Confirm in TEST that the backend sees the browser's address through the Gold router (there may be another load balancer in front), and that a client on a private address can't set its own with `X-Forwarded-For` (GPD-56).
  - Mask the address, cookie and `Authorization` header in the Caddy and WAF logs (GPD-55).
  - Retention: prune `public_client_quota`, and partition `request_audit`.
  - A challenge (CAPTCHA) before new sessions, if abuse shows up.
  - Alerting on public refusal rates.
  - Per-audience response mapping, when the employee directory adds fields to drop.

## Notes

Rotating `PUBLIC_SESSION_SECRET` (deleting the Secret so the next deploy regenerates it, then restarting the backend) ends every public session and restarts the per-address counts. Nothing else depends on it.
