# ADR 0018: Load Fake Seed Data in Local Docker Only, Through a Separate Flyway Location


- **Status:** Proposed
- **Date:** 2026-12-11
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** GPD-14, GPD-15, [ADR 0017](0017-effective-dating-no-deletes.md)

## Context

The program contacts search (GPD-15) needs realistic data to develop against: several ministries, units, topics and programs, including rows that are non-public, ended or not yet effective. That data is invented and must never appear in a deployed environment, where visitors would take it for real contact information.

Migrations are built into one image, `migrations`, that is promoted unchanged from the PR build to TEST and PROD. Flyway scans a location recursively, so anything under `migrations/sql/` loads in every environment that runs that image.

## Decision

We will keep the seed in `migrations/seed/R__fake_seed_data.sql`, a Flyway repeatable migration in a folder next to `sql/`, and load it only when a developer runs the local Docker stack. Flyway reads it only when `FLYWAY_LOCATIONS` includes `filesystem:/flyway/seed`; the default is `filesystem:/flyway/sql`.

- Local: `docker-compose.yml` mounts `./migrations/seed` into the `migrations` service and sets both locations.
- Deployed environments (PR previews, dev, TEST, PROD): never. The `migrations` image does not contain the seed, and no OpenShift template or workflow names the seed location.

The seed is idempotent: it upserts its rows by fixed `public_id`, replaces the child rows of the programs and topics it lists, never deletes, and ends the rows it retires. A closing check fails the migration, and rolls it back, if a seeded value is not clearly fake (phone numbers only from 555-0100 to 555-0199; no other run of three or more digits in any text, apart from area codes and the sample mailbox; no postal code but the sample `V0V 0V0`; no `gov.bc.ca`; emails, URLs and domains only on `.example`). It is a guard against slips, not a privacy review.

## Options considered

### Option 1: A repeatable migration in a separate Flyway location, local Docker only (chosen)

- Pros: Deployed environments cannot load it, because the image does not hold it. Plain SQL next to the schema it fills, in the same tool. Re-runs when the file changes.
- Cons: Only local databases have data until deploys are added. A database that loaded the seed fails Flyway validation if it is later migrated without the seed location, so turning the seed off locally means recreating the database. The SQL is tied to the schema: a later migration that changes a seeded column must update the seed in the same change.

### Option 2: The same location, also loaded in PR previews

- Pros: Reviewers see data on a preview.
- Cons: The seed would have to ship in the image that is promoted to PROD, so a setting becomes the only gate, and the workflow and template need a new input and parameter. Left for a follow-up if previews need data.

### Option 3: A versioned migration in `migrations/sql/`

- Pros: Simplest.
- Cons: Runs everywhere, including PROD. Rejected.

### Option 4: A Prisma seed script in the backend

- Pros: Typed against the models.
- Cons: Puts a seeding code path and its dependencies in the backend image that is promoted to PROD. Nothing in the repository runs `prisma migrate` or `db push`, so the script would be the first thing to run Prisma against a database.

### Option 5: A separate seed image or job

- Pros: The seed is absent from the image that reaches PROD, and could be deployed to previews only.
- Cons: A second image to build, version and deploy, and a second init step to order after migrations, for a proof of concept.

## Consequences

- **Positive:** Nothing deployed can load fake data, with no workflow or template change to get wrong.
- **Negative:** The risks above. GPD-15 and reviewers need a local stack to see seeded data.
- **Follow-up work:** GPD-15 develops against this data. Loading the seed into PR previews is a possible follow-up (Option 2 or 5). When the people tables arrive (GPD-16), the seed must stay free of personal data.
