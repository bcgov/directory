# ADR 0018: Identify Public Records by `public_id`, Never by a Database Id

- **Status:** Proposed
- **Date:** 2026-12-11
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [ADR 0005](0005-shared-zod-schemas.md), [ADR 0008](0008-explicit-response-mapping.md), GPD-13

## Context

Directory tables use integer identity primary keys (`id`), which are compact and suit joins. The site also needs an identifier for each record in API responses, URLs, and route and search parameters. A sequential id is a poor fit there:

- A client can walk the ids (`1`, `2`, `3`, ...) and collect every record by counting instead of searching. Random UUIDs prevent that, but a UUID returned by search can still be replayed on a detail route. Search and direct lookup each need their own rate limiting; a later ticket adds it. Search runs over interim frontend content today (`frontend/src/services/directory.ts`).
- The ids reveal how many records exist and the order they were created in.
- URLs become tied to database keys, so a re-import that renumbers rows breaks bookmarked links.

## Decision

Every table that backs a public record has `public_id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE`. API responses, URLs, and route and search parameters identify a record only by its `public_id`. The integer `id` and foreign-key ids never leave the server.

## Options considered

### Option 1: Integer primary key plus a random `public_id` (chosen)

- Pros: Public identifiers can't be guessed or walked, and reveal nothing about counts or order. URLs don't depend on `id`. Joins and foreign keys stay on small integers.
- Cons: Two identifiers per row, and one more unique index per table. Every response has to leave `id` out. Links survive a re-import only if the import keeps each record's `public_id`.

### Option 2: Expose the integer `id`

- Pros: One identifier. Nothing to map.
- Cons: Enumerable. Leaks counts and creation order. Ties URLs to database keys.

### Option 3: UUID primary key

- Pros: One identifier, not enumerable.
- Cons: Larger foreign keys and indexes on every relation. The identifier in URLs is still the database key, so it can't change without rewriting every reference.

### Option 4: Expose the legacy GTDS codes

- Pros: Short and readable. Already in the legacy data.
- Cons: Only the organization code is known to be unique. Short codes can be walked. Ties URLs to the legacy system's codes.

## Consequences

- **Positive:** Records can't be harvested by counting. One rule for every public table.
- **Negative:** An extra column and index per table. A `public_id` is not readable. It is not a secret either: access rules still decide who may see a record.
- **Follow-up work:** GPD-13 adds `public_id` to `organization` and `organizational_unit`. The GPD-15 response schemas and routes use `public_id`. A later ticket rate-limits search and direct lookup separately. GPD-31 adds the person table with public_id; GPD-16 adds the employee fields. Import work must preserve each record's existing `public_id`, or published links break. The enforcement point is the response mapping of [ADR 0008](0008-explicit-response-mapping.md): a mapper returns `publicId` and never `id` or a foreign-key id.
