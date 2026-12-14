# ADR 0020: Load Seed Data in PR Previews and TEST, Never in PROD

- **Status:** Proposed
- **Date:** 2026-12-14
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [ADR 0017](0017-release-based-prod-deploys.md), GPD-11

## Context

The directory is shown to the team and to stakeholders on PR previews and TEST, and developers need realistic data on every preview. Until now the seed (public ministry and program contacts, plus generated people) loaded only in local Docker, so those environments had tables and no rows.

The seed must never reach PROD. PROD's data will come from the real sources, and a seed row there would look like real directory data. The migrations image is built once and promoted, so the seed file ships inside the PROD image too. The only thing that can keep it out of PROD is how each environment is deployed.

## Decision

The seed loads in local Docker, PR previews and TEST, and never in PROD. It runs through Flyway in the existing `migrations` initContainer, as an `afterMigrate` callback kept in its own location (`migrations/seed/`, copied to `/flyway/seed`), switched on per environment through `FLYWAY_LOCATIONS`. There is no new image and no separate container.

The seed loads once into an empty database. A later deploy changes nothing, and there are no upserts. TEST is refreshed by a person resetting its database; the steps are in the README.

PROD is kept clear in four independent layers:

1. `reusable-deploy.yml` has a `seed` input that defaults to false. Only `pr-open.yml` and `merge.yml` set it, and `release.yml` never does.
2. The same workflow stops before anything deploys when `seed` is true and either the environment or the target is `prod`.
3. The template default for `FLYWAY_LOCATIONS` in `backend/openshift.deploy.yml` has no seed location.
4. The seed SQL refuses to run unless the zone passed to Flyway is `local`, `test` or a pull request number. An unknown or empty zone is refused too.

Layer 4 is only as good as the deploy inputs: the zone is the same value the deploy used for the rest of the environment. The load itself is one transaction under an advisory lock, so two backend pods starting together load it once, and a failed count check leaves no rows.

Generated people get obviously fake surnames (Sample, Example, Testperson and similar). Non-PROD sites send `X-Robots-Tag: noindex` and serve a `robots.txt` that disallows everything; the default is non-PROD, so a forgotten setting fails safe. PROD stays indexable, with a `robots.txt` that disallows `/api/` and search result URLs.

The public seed is exempt from the rule that rate limiting lands before real data is exposed. Every value in it is already published on gov.bc.ca and the people are fake. GPD-28 still owns rate limiting, for abuse and cost.

## Options considered

### Option 1: A Flyway callback in a separate location (chosen)

- Pros: Runs in the migrations step that already exists, on every deploy path, with no new container. PROD is excluded by configuration and again by the SQL. Local Docker runs the same file the same way.
- Cons: The seed file ships in the PROD image, so the gate is deploy configuration, not the image.

### Option 2: A versioned or repeatable migration in `migrations/sql/`

- Pros: Simple.
- Cons: It would run in PROD.

### Option 3: A separate `psql` container or Job

- Pros: The seed stays out of the migrations image.
- Cons: A new image or container to build, deploy and keep in step, and the local and OpenShift paths would differ.

### Option 4: A second image variant with the seed

- Pros: PROD's image has no seed file.
- Cons: Two images to build and promote, and a wrong tag in a deploy would bring the seed to PROD.

## Consequences

- **Positive:** Previews and TEST demo with realistic data. The same file loads locally and on OpenShift, and the seeded end-to-end tests run in CI against previews and TEST.
- **Negative:** The seed file is in the PROD migrations image, so the layers above must hold. A pull request that changes seed rows turns the seeded end-to-end tests red on TEST, and on its own already-seeded preview, until that database is reset. A database seeded before this change keeps its old surnames until it is reset.
- **Noindex window:** On the first deploy of an environment, the seed can be live a few minutes before the frontend starts sending noindex, and longer if the frontend rollout fails. This is accepted, because the data is public and the people are fake.
- **Bare listings:** A preview or TEST URL found through a link, such as the public PR comments, may be listed as a bare URL with no content, because `robots.txt` stops crawlers fetching the page and so they never see the noindex header. This is accepted because the data is public and the people are fake.
- **Follow-up work:** GPD-28 adds rate limiting. `latest` can point at an older migrations image than a later PR needs; that is tracked separately as GPD-33.
