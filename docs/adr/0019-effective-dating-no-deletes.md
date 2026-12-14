# ADR 0019: Effective-Date Directory Records Instead of Deleting Them

- **Status:** Proposed
- **Date:** 2026-12-11
- **Deciders:** Directory team
- **Product team:** B.C. government directory
- **Related:** [ADR 0007](0007-backend-controller-service-repository.md), [ADR 0018](0018-public-identifiers.md), GPD-13, GPD-7

## Context

Government organizations change: a ministry is renamed, merged or closed, and a branch moves or is retired. The directory has to show the current state, and a new organization often takes effect on a set date known weeks ahead. Deleting a row loses its history and breaks any link that points at it. A published `public_id` (ADR 0018) should keep resolving to something meaningful.

The public site must never show a record that has ended or has not started yet. A single missed filter would leak a future reorganization or a retired contact.

## Decision

Directory records (`organization`, `organizational_unit` and `person`; GPD-16 adds the employee fields to `person`) are never physically deleted. Each has an `effective_date` (default now) and a nullable `end_date`, where null means current. A record applies from `effective_date` up to `end_date`. Archiving a record means setting its `end_date`. A future `effective_date` schedules a new record.

A row is one organization or unit, and keeps its `public_id` and relationships for as long as it is that entity. A rename edits the name in place. A new row is only for a genuinely new entity, and an ended row is one that closed or was replaced by a different entity, such as a merger. Scheduling a rename ahead of time is not supported yet and waits for a requirement. There is no row per version; audit logging (GPD-7) records who changed what.

Reads of public data return only active rows: `effective_date <= now` and (`end_date` is null or `end_date > now`). The filter lives in the repository ([ADR 0007](0007-backend-controller-service-repository.md)), and the public API must never return ended or not-yet-effective rows.

## Options considered

### Option 1: `effective_date` and `end_date` on each record (chosen)

- Pros: One mechanism covers archiving and scheduling new records. A record's state follows from its dates, so there is one source of truth. Links keep resolving.
- Cons: Every repository read has to filter, and a missed filter leaks. Codes stay unique across ended rows, so reusing a code needs a partial unique index, which Prisma can't express.

### Option 2: An `archived` flag or `deleted_at` soft delete

- Pros: Simple to add and to read.
- Cons: Can't schedule a new record ahead of time. The flag and the date can disagree, so there are two sources of truth.

### Option 3: A row per version (full history)

- Pros: Complete history of every field.
- Cons: `public_id` and foreign keys must then point at an entity, not a row, and every query has to pick a version. Too heavy for now; audit logging covers who changed what.

### Option 4: Hard delete

- Pros: Smallest tables. Nothing to filter.
- Cons: Loses history and breaks links.

## Consequences

- **Positive:** Nothing is lost, new records can be entered ahead of time, and published links keep resolving.
- **Negative:** Every repository read filters on the dates. Writers must end a unit's subtree with its organization and must not let a child outlive its parent; the database doesn't check that. Codes stay unique across ended rows. The restricted deletes in GPD-13 already fit this rule.
- **Follow-up work:** GPD-13 adds `effective_date`, `end_date`, a check that `end_date` is after `effective_date`, and an index on `end_date` to `organization` and `organizational_unit`. GPD-15 reads apply the active filter. GPD-31 gives `person` the same columns.
