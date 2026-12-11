# ADR 0012: One Frontend Data Module per Resource

- **Status:** Accepted
- **Date:** 2026-12-10
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [ADR 0005](0005-shared-zod-schemas.md), [ADR 0011](0011-frontend-routes-own-data.md)

## Context

The directory API doesn't exist yet. `frontend/src/services/directory.ts` serves interim content from `content/programTopics.ts`, validated with the same shared schemas the API will use, so that switching to the API changes no component. `apiFetch.ts` provides `apiGet(path, schema)` for real calls. The template's older `service/api-service.ts` (Axios) is also still present. As resources arrive (search, ministries, people), calls could end up scattered across routes and components.

## Decision

- Each API resource has one module in `frontend/src/services/`, for example `search.ts`, `ministries.ts`, `people.ts`. It owns that resource's paths, requests and response schemas, and exports named functions such as `searchDirectory(query)`.
- Every request goes through `apiGet` / `apiFetch`, which parses the response with its schema from `@directory/shared` (ADR 0005) and attaches the token for signed-in calls.
- Routes call these functions. Nothing else builds API paths or calls `fetch`.
- The template's `service/api-service.ts` is removed once nothing uses it.

## Options considered

### Option 1: One module per resource over `apiGet` (chosen)

- Pros: Switching from interim content to the API, or changing an endpoint, touches one file. Every response is validated. One place handles auth headers and errors.
- Cons: A small module even for a single call.

### Option 2: One `api.ts` for everything

- Pros: One file.
- Cons: Grows without limit and attracts merge conflicts.

### Option 3: TanStack Query hooks per resource

- Pros: Caching, retries, background refresh.
- Cons: Overlaps with the router's loaders and caching for a mostly read-only site. Can be added later inside these modules if needed.

## Consequences

- **Positive:** Swapping the interim content for the API is one change per resource.
- **Negative:** None significant.
- **Follow-up work:** Split `directory.ts` by resource when the API lands. Remove `service/api-service.ts`.
