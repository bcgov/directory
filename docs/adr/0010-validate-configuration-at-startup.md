# ADR 0010: Validate Configuration at Start-Up

- **Status:** Proposed
- **Date:** 2026-12-10
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [ADR 0005](0005-shared-zod-schemas.md), [ADR 0006](0006-sign-in-and-session-timeout.md)

## Context

The backend reads its settings from environment variables set by docker compose, OpenShift templates and GitHub variables. Each module reads `process.env` itself. `loadAuthConfig` already throws when `KEYCLOAK_CLIENT_ID` is missing, but the database settings fall back to defaults in `prisma.config.ts`, and other variables are read when first used. A missing or mistyped variable shows up as failed requests after a deploy, not as a pod that won't start.

## Decision

The backend validates its whole environment once, at start-up, with one Zod schema. The app refuses to start if a variable is missing or invalid, and the error names the variable. Modules get typed settings from the validated config, not from `process.env`.

A new variable is added to `backend/.env.example`, the schema, and the OpenShift template or docker compose file that sets it, in the same pull request.

## Options considered

### Option 1: One Zod schema at start-up (chosen)

- Pros: A bad deploy fails before it takes traffic, and OpenShift keeps the previous pod. One list of every setting. Uses Zod, which the repo already uses (ADR 0005).
- Cons: Each new variable is added in several places.

### Option 2: `@nestjs/config` with its own validation

- Pros: NestJS-standard.
- Cons: Adds a dependency to do what a small Zod schema does.

### Option 3: Each module checks its own variables (current state)

- Pros: No central file.
- Cons: Checks are inconsistent, and some happen only at first use.

## Consequences

- **Positive:** Configuration errors surface at deploy time with a clear message.
- **Negative:** Tests need a valid environment or an explicit test config.
- **Follow-up work:** Create the schema and move `loadAuthConfig`'s checks into it. Decide whether the frontend's runtime settings (`frontend/src/env.ts`) get the same treatment.
