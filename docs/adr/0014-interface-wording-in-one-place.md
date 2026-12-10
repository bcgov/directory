# ADR 0014: Keep Interface Wording in One Place

- **Status:** Proposed
- **Date:** 2026-12-10
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** UX handoff `docs/content.md` (approved interface copy)

## Context

The UX team owns the directory's wording and has supplied approved interface copy in the developer handoff. Today the text is written inline in components such as `FindContactPage` and `ComingSoon`. When UX changes a phrase, or a reviewer checks the site against the approved copy, they have to search every component. No translation is planned.

## Decision

User-facing text lives in content modules under `frontend/src/content/`, one per area (for example `search.ts`, `session.ts`), matching the approved copy. Components import the strings they show. Text with values in it uses small functions, for example `resultsFor(query)`, never string concatenation in the component.

Wording that differs from the approved copy is raised with UX before it ships.

## Options considered

### Option 1: Plain TypeScript content modules (chosen)

- Pros: Typed, so a missing string is a compile error. One place to compare with the approved copy. No dependency.
- Cons: Components are a little less readable without the text inline.

### Option 2: An i18n library (react-i18next, FormatJS)

- Pros: Ready for translation.
- Cons: Adds a dependency and a runtime lookup for a site with one language. Can be adopted later from these modules.

### Option 3: Text inline in components (current state)

- Pros: Easy to read.
- Cons: Copy changes and copy reviews mean searching the codebase.

## Consequences

- **Positive:** UX changes are small, reviewable diffs. Copy can be checked against the handoff in one place.
- **Negative:** Every new string is added in two files.
- **Follow-up work:** Move the splash page and sign-in text into content modules. Add the handoff's `content.md` to `docs/`.
