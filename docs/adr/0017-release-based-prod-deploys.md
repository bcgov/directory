# ADR 0017: Deploy PROD Only From a Published Release

- **Status:** Proposed
- **Date:** 2026-12-11
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [`.github/workflows/release.yml`](../../.github/workflows/release.yml), [`.github/workflows/merge.yml`](../../.github/workflows/merge.yml), bcgov/nr-fsp (same model)

## Context

The quickstart deploys every merge to `main` to TEST and then PROD. The team wants PROD changes to be deliberate and versioned, as nr-fsp does on Gold.

## Decision

- Merges to `main` deploy to TEST and run the tests there, and stop.
- Publishing a GitHub release deploys PROD. `release.yml` finds the images built for the release's commit (`bcgov/actions/image-tracker`), tags all three (migrations, backend, frontend) with the release name only after every one is found, deploys that tag to PROD, syncs Sysdig alerts, and moves the `:prod` tag.
- Nothing is rebuilt for a release, so PROD runs exactly the images TEST ran.

## Options considered

### Option 1: Release-based PROD deploys (chosen)

- Pros: PROD changes are explicit and versioned. Release tags in GHCR make rollback a redeploy of an earlier release.
- Cons: Someone must publish a release; TEST can run ahead of PROD.

### Option 2: PROD on every merge (quickstart default)

- Pros: No manual step.
- Cons: Every merge reaches the public site as soon as TEST passes.

## Consequences

- **Positive:** Deliberate, traceable PROD changes; the same images in TEST and PROD.
- **Negative:** A release must come from a commit on `main` whose Merge run built the images; otherwise image resolution fails and nothing deploys.
- **Follow-up work:** Agree on release naming (for example `v0.1.0`) and who publishes releases.
