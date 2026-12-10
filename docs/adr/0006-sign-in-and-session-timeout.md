# ADR 0006: Sign-In With BC Services Card and IDIR, Stateless API, 25-Minute Idle Timeout

- **Status:** Proposed
- **Date:** 2026-12-10
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [README: Sign-in and sessions](../../README.md#sign-in-and-sessions), nr-fsp (nr-fspts) for the patterns reused here

## Context

The directory is public, but some features (employee lookup) are only for signed-in people: members of the public with the BC Services Card app, and government employees with IDIR. The team already runs BC Gov SSO (Keycloak, standard realm) integrations, and nr-fsp has a reviewed browser sign-in and session-timeout implementation. The API must scale horizontally on OpenShift.

## Decision

- The SPA is a public OIDC client of the directory's CSS integration (client id from the `KEYCLOAK_CLIENT_ID` GitHub variable), using Authorization Code with PKCE (`oidc-client-ts`). Login buttons pass `kc_idp_hint`: the client id for BC Services Card, `bcgovidir` for IDIR. Only those two aliases are accepted from a token; any other provider is refused.
- The API is stateless. It verifies bearer tokens locally against the realm's JWKS (signature, `iss`, `exp`, `azp`, identity provider), with no session store and no introspection call. Endpoints are public unless guarded with `AuthGuard`.
- Claim-to-user mapping lives in `@directory/shared`, so the UI and API agree on who someone is.
- Logout is chained through Siteminder's logoff before Keycloak's end-session, because IDIR keeps its own Siteminder session (sso-docs, "SiteMinder (IDIR / IDIR - MFA) — Chained Logout").
- Sessions end after 25 minutes of inactivity, with a warning and countdown from 20 minutes. This is under the realm's 30-minute refresh token, so "Stay logged in" can always keep its promise. The policy is the same as nr-fsp.

## Options considered

### Option 1: Public SPA client and a stateless API (chosen)

- Pros: Any API replica serves any request. Matches nr-fsp, so the team knows the code. No secrets in the frontend.
- Cons: Tokens are held in the browser (`sessionStorage`), which the strict CSP and the WAF help protect.

### Option 2: Backend-for-frontend with a confidential client and server sessions

- Pros: No tokens in the browser.
- Cons: Needs a shared session store to scale, which conflicts with the stateless requirement. Adds a component to run.

## Consequences

- **Positive:** Simple horizontal scaling. The sign-in and timeout code is shared with an existing, reviewed app.
- **Negative:** Keycloak will not accept wildcard hostnames in redirect URIs, so PR previews use a fixed pool of 50 hostnames (PR number mod 50), registered once on the dev integration.
- **Follow-up work:** Register redirect URIs for dev (the 50 preview hosts and localhost), TEST and PROD. Get BC Services Card approval for PROD. Decide which claims and privacy zone the integration needs.
