# Architecture Decision Records (ADR)

This folder holds the decision records for this repository. Each product team adds its records here.

An ADR captures one significant decision: the context, the choice made, and the consequences. Records are short and never deleted. A changed decision gets a new ADR that supersedes the old one.

## When to write an ADR

Write an ADR when a decision:

- Changes the architecture, platform, or runtime (for example, a new OpenShift resource type or a new backend framework).
- Affects more than one team or component.
- Is hard or costly to reverse.
- Sets a standard others must follow (security controls, data handling, naming).

Do not write an ADR for routine code changes, bug fixes, or small refactors. Use a pull request for those.

## How to create an ADR

1. Pick the next free number. Use four digits, starting at `0001`. Check the existing files in this folder first.
2. Copy [template.md](template.md) to `NNNN-short-title.md`. Use lowercase words joined by hyphens. Example: `0002-use-postgres-for-audit-log.md`.
3. Fill in every section. Set **Status** to `Proposed`.
4. Open a pull request. Ask the owning product team and any affected teams to review.
5. When the team agrees, change **Status** to `Accepted` and merge.

Include the owning product team in the **Product team** field of each record.

Teams work in parallel, so two pull requests can pick the same number. If another pull request merges first with your number, renumber your file and its index row before you merge.

## Status values

| Status | Meaning |
|---|---|
| Proposed | Under review. Not binding yet. |
| Accepted | Agreed and in effect. |
| Rejected | Reviewed and not adopted. Keep the file as a record. |
| Deprecated | No longer applies. Context changed, but no replacement exists. |
| Superseded by ADR MMMM | Replaced by a newer ADR. Link to the new record. |

## Rules

- Do not edit the decision of an `Accepted` ADR. Write a new ADR that supersedes it, then update the old status line to `Superseded by ADR MMMM` with a link.
- Small fixes to typos, links, or formatting are fine at any time.
- Write in plain English. Keep each ADR focused on one decision.
- Link related issues, pull requests, and other ADRs.

## Index

Records `0001`–`0004` capture baseline template decisions inherited from `bcgov/quickstart-openshift`. Product teams creating a new repository from this template should start their own records at `0005` (or supersede inherited ones as needed).

| ADR | Title | Applies to | Status | Product team |
|---|---|---|---|---|
| [0001](0001-golden-path-example.md) | QuickStart Is the Shared Golden-Path Example | Repository template, shared actions | Accepted | Platform / QuickStart |
| [0002](0002-secret-prevention.md) | Secret Prevention for Downstream Repositories | Secrets, CI | Accepted | Platform / QuickStart |
| [0003](0003-downstream-template-updates.md) | How Template Changes Reach Downstream Repositories | Template updates | Accepted | Platform / QuickStart |
| [0004](0004-empty-codeowners.md) | Keep CODEOWNERS Empty in the Template Repository | CODEOWNERS | Accepted | Platform / QuickStart |
| [0005](0005-shared-zod-schemas.md) | Share Zod Schemas Between the Backend and Frontend | API payloads, `shared/` | Proposed | B.C. government directory |
| [0006](0006-sign-in-and-session-timeout.md) | Sign-In With BC Services Card and IDIR, Stateless API, 25-Minute Idle Timeout | Sign-in, tokens, session timeout | Proposed | B.C. government directory |
| [0007](0007-backend-controller-service-repository.md) | Backend Layers: Controller, Service, Repository | Backend modules, database access | Accepted | B.C. government directory |
| [0008](0008-explicit-response-mapping.md) | Build API Responses Field by Field | API responses, personal data | Accepted | B.C. government directory |
| [0009](0009-fail-closed-no-personal-data-in-logs.md) | Fail Closed and Keep Personal Data Out of Logs | Errors, logging | Accepted | B.C. government directory |
| [0010](0010-validate-configuration-at-startup.md) | Validate Configuration at Start-Up | Configuration, environment variables | Accepted | B.C. government directory |
| [0011](0011-frontend-routes-own-data.md) | Frontend Routes Own Data, Components Render | Frontend routes and components | Accepted | B.C. government directory |
| [0012](0012-frontend-data-module-per-resource.md) | One Frontend Data Module per Resource | Frontend API calls | Accepted | B.C. government directory |
| [0013](0013-frontend-hooks-for-screen-logic.md) | Hooks for Screen Logic, Not a View Model for Every Screen | Frontend screen logic, hooks | Accepted | B.C. government directory |
| [0014](0014-interface-wording-in-one-place.md) | Keep Interface Wording in One Place | User-facing text | Accepted | B.C. government directory |
| [0015](0015-import-boundaries.md) | Enforce Import Boundaries Between Packages | Imports between packages | Accepted | B.C. government directory |
| [0016](0016-patroni-database.md) | Run PostgreSQL as a Patroni Cluster | Database | Proposed | B.C. government directory |
| [0017](0017-release-based-prod-deploys.md) | Deploy PROD Only From a Published Release | Deployments | Proposed | B.C. government directory |
| [0018](0018-public-identifiers.md) | Identify Public Records by `public_id`, Never by a Database Id | Database tables, API responses, URLs | Proposed | B.C. government directory |
| [0019](0019-effective-dating-no-deletes.md) | Effective-Date Directory Records Instead of Deleting Them | Database tables, repository reads | Proposed | B.C. government directory |
| [0020](0020-seed-data-in-previews-and-test.md) | Load Seed Data in PR Previews and TEST, Never in PROD | Seed data, deploy configuration | Proposed | B.C. government directory |
| [0021](0021-audit-and-session-lookup-limits.md) | Audit Signed-In Requests and Limit Lookups per SSO Session | Signed-in requests, audit tables, lookup limits | Accepted | B.C. government directory |
| [0022](0022-public-sessions-and-client-limits.md) | Public Sessions by API Cookie, with Per-Client Limits | Public requests, search, ministry list and page, session cookie, client address | Accepted | B.C. government directory |

Add a row for each new ADR. Keep the table sorted by number. **Applies to** names the code or concern the decision governs, in a few words, so a reader can scan the table and open only the records that bear on their change.
