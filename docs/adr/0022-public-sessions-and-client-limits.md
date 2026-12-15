# ADR 0022: Public Sessions by API Cookie, with Per-Client Limits

- **Status:** Proposed
- **Date:** 2026-12-14
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [Audit and security posture](../audit-and-security.md#phase-2-public-users) (requirements AC-5, PD-1 to PD-3), [ADR 0021](0021-audit-and-session-lookup-limits.md), [ADR 0006](0006-sign-in-and-session-timeout.md), [ADR 0009](0009-fail-closed-no-personal-data-in-logs.md), [ADR 0008](0008-explicit-response-mapping.md)

## Context

[ADR 0021](0021-audit-and-session-lookup-limits.md) audits signed-in users and limits their lookups per Keycloak SSO session. Most directory traffic is public: nobody signs in to search for a program, and the employee directory will have a public view as well (directors and above, AC-2). Harvesting protection (AC-5, PD-3) has to cover those users too, but they have no token, no `sid` and no identity.

The constraints:
- The API is stateless ([ADR 0006](0006-sign-in-and-session-timeout.md)) and runs as several replicas.
- Browsers reach it only through Caddy, on the same origin as the site.
- Many legitimate users share one address: an office network or a mobile carrier.
- A harvester can drop cookies or change address.
- IP addresses are personal information under FOIPPA.

Search was public-only, and the frontend sent it without a token so that frequent searches couldn't start token renewals.

## Decision

Search (and later the public employee view) stays **one endpoint for everyone**. The audience is decided per request, and public users get **a session the API issues as a cookie**, backed by **per-address limits**.

- **One endpoint, optional sign-in.** `OptionalAuthGuard`: no `Authorization` header means a public request; a header must hold a valid token (401 otherwise, never a silent fall back to public). The frontend sends the token it already holds on search but never renews for it (`apiGet(…, { renew: false })`). So signed-in users are audited under their SSO session and aren't held to public limits. Public responses will drop fields per audience when there are any to drop (PD-4, [ADR 0008](0008-explicit-response-mapping.md)).
- **The public session cookie.**
  - **Created:** on the first audited public request without a valid cookie.
  - **Format:** `__Host-dir_ps`, holding a random 128-bit key and its HMAC-SHA256.
  - **Attributes:** `HttpOnly; Secure; SameSite=Strict; Path=/`, with no expiry, so it ends when the browser closes.
  - **Server side:** a `public_session` row holds the lookup counter and the limit in force, like `user_session`. Page scripts never see the cookie, and the frontend does nothing to manage it.
- **Per-address limits.** For each client address there is an hourly allowance of new sessions and of audited requests (`public_client_quota`), each counted in a single statement. They stop cookie-dropping bots, while staying high enough for a shared office address.
- **The address is never stored.**
  - Only a keyed hash is kept: HMAC of the address, under a key derived from the secret and the UTC date, so hashes can't be linked across days.
  - It is pseudonymous, not anonymous: anyone holding the secret can recompute it.
  - Express trusts `X-Forwarded-For` hops from private addresses only (Caddy, the OpenShift router), and Caddy trusts the same ranges, so the address is the browser's and can't be spoofed through the header.
- **Signing secret.**
  - In OpenShift, `PUBLIC_SESSION_SECRET` is generated once per environment by `common/openshift.init.yml` (Secret `<name>-<zone>-public-session`), so there's no GitHub secret to manage.
  - It is required in production. Locally, a random secret per process is used.
- **What counts.**
  - Public requests are audited only on handlers marked with `@AuditAction`.
  - `audit_action.counts_as_public_lookup` decides what counts toward the public session limit: today `SEARCH` and `PROFILE_VIEW`.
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
  - Public use is audited and limited before any employee data is public.
  - "Sign in for more" is true, because signed-in searches run under the sign-in session.
  - Thresholds are configuration.
- **Negative:**
  - Every public search writes an audit row and updates two counters, so the write load grows with public traffic. Partitioning `request_audit` and pruning `public_client_quota` are needed before launch, not later.
  - The client hash and the cookie are personal information to cover in the privacy impact assessment (GPD-22) and the privacy notice.
  - Load tests from one address hit the limits unless the environment raises them.
- **Follow-up work:**
  - Confirm in a PR preview that the backend sees the browser's address through the Gold router; there may be another load balancer in front.
  - Retention: prune `public_client_quota`, and partition `request_audit`.
  - A challenge (CAPTCHA) before new sessions, if abuse shows up.
  - Alerting on public refusal rates.
  - Per-audience response mapping, when the employee directory adds fields to drop.

## Notes

Rotating `PUBLIC_SESSION_SECRET` (deleting the Secret so the next deploy regenerates it, then restarting the backend) ends every public session and restarts the per-address counts. Nothing else depends on it.
