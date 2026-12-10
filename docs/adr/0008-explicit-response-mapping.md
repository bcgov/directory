# ADR 0008: Build API Responses Field by Field

- **Status:** Proposed
- **Date:** 2026-12-10
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [ADR 0005](0005-shared-zod-schemas.md), [ADR 0007](0007-backend-controller-service-repository.md), UX handoff `docs/privacy-rules.md`

## Context

The directory is public, and the privacy rules limit what may be shown about a person, and to whom. ADR 0005 parses every response through its Zod schema, which strips fields the schema doesn't declare. That catches a leak only if the schema is right. A schema can be widened in the same pull request that adds a database column, and then the new field goes public without anyone deciding it should. Database rows will also hold fields that must never leave the server, such as internal identifiers and fields for signed-in users only.

## Decision

Services build each response object by naming every field they return, from the repository's result. They never spread or return a database row (`...row`, `return row`). The response is still checked by `@ZodResponse(schema)` (ADR 0005), so there are two independent checks.

A response that differs by audience (anonymous, BC Services Card, IDIR) has one mapping function per audience, so what each audience sees can be read in one place.

## Options considered

### Option 1: Explicit field-by-field mapping, plus the schema check (chosen)

- Pros: Exposing a field takes a deliberate line of code that a reviewer sees. Privacy review reads the mapping functions, not the database model. Independent of the schema, so one mistake doesn't leak data.
- Cons: More code. Each new field is added in the schema and the mapping.

### Option 2: Rely on schema stripping alone (ADR 0005)

- Pros: Less code. Already in place.
- Cons: One mistake, a widened schema, exposes data. The schema is shared with the frontend, so it changes often for display reasons.

### Option 3: Select only the needed columns in Prisma

- Pros: Data never loads.
- Cons: Puts the privacy decision in the repository, against ADR 0007. Still needs mapping for computed or audience-specific fields.

## Consequences

- **Positive:** Every public field is a reviewed decision. Audience differences are visible in one function each.
- **Negative:** Some repetition between schema and mapping.
- **Follow-up work:** Write the mappers for the first directory endpoints. Add a test per audience that checks the response has exactly the expected keys.
