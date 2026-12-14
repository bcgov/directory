# ADR 0011: Frontend Routes Own Data, Components Render

- **Status:** Accepted
- **Date:** 2026-12-10
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [ADR 0012](0012-frontend-data-module-per-resource.md), [ADR 0013](0013-frontend-hooks-for-screen-logic.md)

## Context

The frontend uses React 19 with TanStack Router. The splash page already splits its work: `routes/index.tsx` loads data in a route `loader`, keeps the search term in the URL, and passes plain props and callbacks to `FindContactPage`. Other parts don't follow that split. `FindContactPage` reads and clears `sessionStorage`, and `LoginMenu` calls the auth layer directly. More screens are coming (browse ministries, check a contact, employee lookup), and different authors and coding assistants will each pick a pattern unless one is set.

## Decision

- **Routes own data and state.** A route's `loader` fetches data. Search parameters, validated with Zod, hold the screen's state, so Back, refresh and shared links work.
- **Components render.** They take typed props and call callbacks. They don't fetch, read or write browser storage, or import `oidc-client-ts` or auth internals.
- Auth state reaches components through `useAuth()` only.

ESLint `no-restricted-imports` rejects `services/`, `oidc-client-ts` and `@/auth/keycloak` imports under `components/`, and a rule rejects `sessionStorage` and `localStorage` there.

## Options considered

### Option 1: Routes own data, components render (chosen)

- Pros: Matches how TanStack Router is meant to be used and what the splash page already does. Components test with plain props. URL state comes free.
- Cons: Route files grow for complex screens (see ADR 0013).

### Option 2: Components fetch their own data (`useEffect` or a query hook inside the component)

- Pros: Familiar.
- Cons: Loading states and errors are spread through the tree. Harder to test. Loses router preloading.

### Option 3: A global store (Redux, Zustand) for screen state

- Pros: One state container.
- Cons: Most state here is server data or URL state, which the router already handles. Adds a dependency.

## Consequences

- **Positive:** One pattern for every screen. Components are simple to test and review.
- **Negative:** Existing exceptions need fixing.
- **Follow-up work:** Move the session-expired flag out of `FindContactPage` and behind the auth layer. Add the lint rules.
