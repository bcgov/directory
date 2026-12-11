# ADR 0007: Backend Layers: Controller, Service, Repository

- **Status:** Accepted
- **Date:** 2026-12-10
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [ADR 0005](0005-shared-zod-schemas.md), [ADR 0008](0008-explicit-response-mapping.md)

## Context

The backend is NestJS with Prisma 7. Today it has only the `me` and health endpoints, and nothing queries directory data yet. The data model is being designed separately, and the search, ministry and people endpoints will follow it. NestJS does not dictate where database access goes, so without a rule each module picks its own: some controllers call Prisma, some services do. Privacy and rate-limit reviews then have to read every file to find the queries.

## Decision

Each backend feature is a NestJS module with three layers:

- **Controller:** HTTP only. Routes, guards, parameter validation, and mapping a service result to a status code.
- **Service:** the rules. Decides what to fetch, applies the privacy rules, and builds the response.
- **Repository:** the only code that imports Prisma. Returns plain objects to the service.

Controllers and services may not import Prisma or a generated Prisma type. ESLint `no-restricted-imports` enforces this.

## Options considered

### Option 1: Controller, service, repository (chosen)

- Pros: Every query is in one kind of file, so a privacy or performance review knows where to look. Services can be unit-tested with a fake repository, without a database. Follows the NestJS documentation and the team's other NestJS apps.
- Cons: One more file per feature. Simple lookups pass straight through the repository.

### Option 2: Services call Prisma directly

- Pros: Fewer files. Common in NestJS examples.
- Cons: Queries and rules mix, so a reviewer has to read the whole service to see what data leaves the database. Service tests need a database or a Prisma mock.

### Option 3: Generic repository over Prisma (`findById`, `findAll` for every model)

- Pros: Uniform.
- Cons: Hides Prisma's typed queries behind a weaker interface. Directory searches need specific queries, not generic ones.

## Consequences

- **Positive:** One place to audit queries. Faster service tests.
- **Negative:** More files per feature.
- **Follow-up work:** Add the `no-restricted-imports` rule to `backend/eslint.config.mjs`. Apply the pattern to the first directory endpoint.
