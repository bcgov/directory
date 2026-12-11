# ADR 0013: Hooks for Screen Logic, Not a View Model for Every Screen

- **Status:** Accepted
- **Date:** 2026-12-10
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [ADR 0011](0011-frontend-routes-own-data.md)

## Context

ADR 0011 keeps components to rendering, but some screens have behaviour that belongs to neither the route nor a component: session timeout with its warning and countdown, multi-step forms, or a search that reacts as you type. `SessionTimeout.tsx` is about 300 lines that mix timers, token renewal, logout and the dialog. Some teams use MVVM and give every screen a view model. Most screens in this directory show search results and don't need one.

## Decision

- When a screen or component has non-trivial behaviour (timers, multi-step state, coordination between several calls), that behaviour goes in a `useX()` hook in the same folder. The hook has its own tests, and the component renders what the hook returns.
- A screen that only shows what its route loaded has no hook.
- Hooks follow the same limits as components for data: they call `services/` functions and `useAuth()`, not `fetch` or `oidc-client-ts` directly.

## Options considered

### Option 1: Hooks only where there's logic (chosen)

- Pros: Complex behaviour is tested without rendering. Simple screens stay simple.
- Cons: "Non-trivial" is a judgment call, made in code review.

### Option 2: MVVM, with a view-model hook for every screen

- Pros: Fully uniform and easy to enforce with lint.
- Cons: Many hooks would only pass loader data through. Adds files and indirection with little benefit for a mostly read-only site.

### Option 3: Logic inside components

- Pros: Fewest files.
- Cons: Large components that are hard to test, such as the current `SessionTimeout.tsx`.

## Consequences

- **Positive:** Behaviour is tested directly. The pattern scales up only where needed.
- **Negative:** Reviewers decide case by case when a hook is warranted.
- **Follow-up work:** Split `SessionTimeout.tsx` into a `useSessionTimeout()` hook and a dialog component.
