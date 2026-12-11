# ADR 0018: Load Fake Seed Data in Local and PR Previews Only, Through a Separate Flyway Location

- **Status:** Proposed
- **Date:** 2026-12-11
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** GPD-14, GPD-15, [ADR 0017](0017-effective-dating-no-deletes.md)

## Context

The program contacts search (GPD-15) needs realistic data to develop and test against: several ministries, units, topics and programs, including rows that are non-public, ended or not yet effective. That data is invented and must never appear in TEST or PROD, where visitors would take it for real contact information.

Migrations are built into one image, `migrations`, that is promoted unchanged from the PR build to TEST and PROD. Flyway scans a location recursively, so anything under `migrations/sql/` loads in every environment that runs that image. The decision has to hold even if someone forgets a setting, so it cannot depend on what is inside the image.

## Decision

We will keep the seed in `migrations/seed/R__fake_seed_data.sql`, a Flyway repeatable migration in a folder next to `sql/`. Flyway reads it only when `FLYWAY_LOCATIONS` includes `filesystem:/flyway/seed`. The default is `filesystem:/flyway/sql`, so a deploy that says nothing loads no seed.

- Local: `docker-compose.yml` sets both locations on the `migrations` service.
- PR previews: `pr-open.yml` passes `seed: true` to `reusable-deploy.yml`, which passes both locations to the backend template's `migrations` init container.
- TEST and PROD: `merge.yml` and `release.yml` do not pass `seed`, and `reusable-deploy.yml` fails the run if `seed` is set with a GitHub environment, a non-numeric target or a namespace that does not end in `-dev`.

The seed is idempotent: it upserts its rows by fixed `public_id`, replaces the child rows of the programs and topics it lists, never deletes, and ends the rows it retires. A closing check fails the migration, and rolls it back, if a seeded value is not clearly fake (a `.example` email or URL, phone numbers only from 555-0100 to 555-0199, no other run of three or more digits in any text apart from area codes and the sample mailbox, no `gov.bc.ca`).

## Options considered

### Option 1: A repeatable migration in a separate Flyway location (chosen)

- Pros: Off by default, with the opt-in set in one place per environment. Plain SQL next to the schema it fills, in the same tool. Re-runs when the file changes. The image is the same everywhere.
- Cons: The seed file ships inside the image that reaches PROD, so the location setting is the only gate. A database that loaded the seed fails Flyway validation if it is later migrated without the seed location, so turning the seed off locally means recreating the database. The SQL is tied to the schema: a later migration that changes a seeded column must update the seed in the same change.

### Option 2: A versioned migration in `migrations/sql/`

- Pros: Simplest.
- Cons: Runs everywhere, including PROD. Rejected.

### Option 3: A Prisma seed script in the backend

- Pros: Typed against the models.
- Cons: Puts a seeding code path and its dependencies in the backend image that is promoted to PROD. Nothing in the repository runs `prisma migrate` or `db push`, so the script would be the first thing to run Prisma against a database.

### Option 4: A separate seed image or job

- Pros: The seed is absent from the image that reaches PROD.
- Cons: A second image to build, version and deploy, and a second init step to order after migrations, for a proof of concept. It can be adopted later if "not in the image" becomes a requirement.

## Consequences

- **Positive:** One mechanism for local and PR previews, off by default and refused outright for TEST and PROD by the deploy workflow.
- **Negative:** The risks above. The PR preview path (the `seed` input reaching the init container, and the preview database being seeded) first runs when PR deploys are enabled; until then it is checked by reading and `actionlint` only.
- **Follow-up work:** GPD-15 develops against this data. When the people tables arrive (GPD-16), the seed must stay free of personal data. The scheduled SchemaSpy job points at `migrations/sql` only, so the generated documentation never includes the seed.

## Notes

Revisit if the seed needs to be absent from the PROD image, or if it grows beyond a few hundred rows.
