# ADR 0009: Fail Closed and Keep Personal Data Out of Logs

- **Status:** Proposed
- **Date:** 2026-12-10
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [ADR 0006](0006-sign-in-and-session-timeout.md), UX handoff `docs/privacy-rules.md`

## Context

Most of what the directory serves is business contact information, which FOIPPA excludes from personal information, so public searches carry little privacy risk. Three things do:

- **Signed-in members of the public.** BC Services Card users are citizens. Their tokens and claims (name, email, identifier) are personal information.
- **The signed-in tier.** Staff below director are visible only to signed-in users, and exempt employees must not be individually identifiable (privacy rules). A log of signed-in searches records who looked up whom, and can name an exempt employee.
- **Errors.** NestJS's default exception handling returns the message of some errors to the client, and an unexpected error can log the object that caused it.

Logs are kept for weeks, shipped to shared platform tooling, and read by more people than the application data. The privacy rules also require monitoring for automated harvesting before launch, which needs request logs for public traffic.

Today `backend/src/middleware/req.res.logger.ts` logs `originalUrl`, including the query string, for every request.

## Decision

- **Errors fail closed.** A global exception filter answers any error that isn't a deliberate `HttpException` with a generic 500 and a request id. It logs only the request id, the error's name and a fixed code, never the message or the object.
- **Errors never echo input.** 400 and 404 responses describe what was wrong without repeating the submitted value.
- **No tokens or claims in logs.** Never log an access or ID token, or claims such as name, email or BC Services Card identifier.
- **Signed-in requests log no search terms.** Requests that carry a bearer token, or reach a guarded route, are logged by path without the query string. Request bodies are never logged.
- **Public requests may log query strings,** except under `/api`, where the backend drops them; Caddy, the Prisma query log and the database's slow-statement log also keep search text out, though the WAF's logs still record the requests it flags, until the privacy impact assessment (GPD-22) decides. Harvesting monitoring for search relies on request counts per client.
- Services let errors propagate to the filter rather than logging them themselves.

## Options considered

### Option 1: Fail closed, keep identity and signed-in searches out of logs (chosen)

- Pros: A bug can't leak data through an error message. Citizen identity and signed-in lookups stay out of shared tooling. Public traffic stays visible for abuse monitoring.
- Cons: Two logging rules depending on the request. Debugging signed-in issues relies on request ids.

### Option 2: Strip query strings from every request

- Pros: One simple rule.
- Cons: Loses the public search patterns needed to detect harvesting.

### Option 3: Keep NestJS defaults

- Pros: No work.
- Cons: Signed-in searches are already logged. Some errors return internal messages to the client.

## Consequences

- **Positive:** Logs can go to platform tooling without exposing citizens' identities or signed-in lookups. Harvesting monitoring has what it needs, except search text.
- **Negative:** The request logger must know whether a request is signed in.
- **Follow-up work:** Add the global exception filter. Make `req.res.logger.ts` drop the query string for signed-in requests. Check Caddy's access log format for the same. Add a test that an unexpected error returns a generic body.
