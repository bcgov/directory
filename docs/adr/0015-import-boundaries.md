# ADR 0015: Enforce Import Boundaries Between Packages

- **Status:** Proposed
- **Date:** 2026-12-10
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [ADR 0005](0005-shared-zod-schemas.md)

## Context

The repository has three TypeScript packages: `backend/`, `frontend/` and `shared/`. ADR 0005 makes `shared/` a dependency of both apps. Nothing stops a file in one app from importing from the other through a relative path, `shared/` from importing an app, or modules from importing each other in a cycle. Such imports compile and then break the Docker builds, which copy only part of the tree, or pull server code into the browser bundle.

## Decision

dependency-cruiser runs in CI next to ESLint and fails on any of these:

- `frontend/` importing from `backend/`, or `backend/` from `frontend/`.
- `shared/` importing from either app.
- An import cycle within a package.
- Production code importing tests or dev dependencies.

## Options considered

### Option 1: dependency-cruiser in CI (chosen)

- Pros: Checks the whole import graph, including cycles. One config file. Runs in seconds.
- Cons: Another dev dependency and config to maintain.

### Option 2: ESLint `import/no-cycle` and `no-restricted-imports`

- Pros: Uses the existing ESLint setup.
- Cons: `import/no-cycle` is slow on large graphs, and cross-package rules are awkward to express per package.

### Option 3: Rely on code review

- Pros: No tooling.
- Cons: Relative imports across packages are easy to miss in review.

## Consequences

- **Positive:** Package boundaries hold without relying on reviewers.
- **Negative:** One more CI step.
- **Follow-up work:** Add `.dependency-cruiser.cjs` and an npm script, and run it in `analysis.yml`.
