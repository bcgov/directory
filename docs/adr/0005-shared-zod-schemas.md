# ADR 0005: Share Zod Schemas Between the Backend and Frontend

- **Status:** Proposed
- **Date:** 2026-12-10
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [`shared/`](../../shared/), [README: Shared schemas](../../README.md#shared-schemas)

## Context

The backend (NestJS) and frontend (React) are both TypeScript, and every API response crosses a network boundary. Types written separately on each side drift. TypeScript types also vanish at runtime, so a response that does not match is not caught until something renders wrongly. The data model is still being designed, so the API will change often in the coming months.

## Decision

API payloads are described once, as Zod schemas in a local package, `@directory/shared` (`shared/`). Both apps depend on it with `file:../shared`. The backend parses every response through the declared schema (`@ZodResponse`) and validates input with `ZodValidationPipe`. The frontend parses every response with `apiGet(path, schema)`. Types are inferred from the schemas.

## Options considered

### Option 1: Shared Zod package, validated on both sides

- Pros: One definition. Drift fails loudly at the boundary, on either side. Responses are stripped to declared fields, so nothing leaks by accident. No generator to run or keep in sync.
- Cons: The shared package must be built before either app (handled by `postinstall` and in the Dockerfiles). Images must be built from the repository root.

### Option 2: OpenAPI generated from NestJS decorators, with a generated client

- Pros: Standard; Swagger already exists.
- Cons: Decorators and types are written separately and can disagree. No runtime validation in the browser without more tooling. Adds a generation step to CI.

### Option 3: npm workspaces monorepo

- Pros: One install, hoisted dependencies.
- Cons: Changes every quickstart workflow, the shared actions' per-directory assumptions and Renovate's setup. Option 1 gets the same result for less.

## Consequences

- **Positive:** The API contract is in one place and enforced at runtime on both sides.
- **Negative:** Backend and frontend Docker builds use the repository root as context. `shared/` changes trigger both app builds.
- **Follow-up work:** Replace the provisional program-contact and search schemas with schemas derived from the agreed data model.
