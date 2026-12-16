# Directory data model

The goal is to help people find contact information for government programs without needing to understand any internal organizational structure. Visitors reach a program by searching its name, description, topics and plain-language terms; the organization hierarchy below records who owns and maintains each program, so a reorganization moves one link and leaves search results unchanged.

How the directory organizes government, from the top down to a program contact, and who leads each ministry. The organization, unit, program and leadership tables exist now; all are provisional (GPD-13, GPD-14, GPD-31).

## Hierarchy

Government is the implicit top level. Every organization has a type. Ministries hold a tree of units (divisions, branches and smaller units, to any depth). A program belongs to one organization and, optionally, to one unit in that organization's tree. Topics cut across that tree: a program is in any number of topics, and a topic can hold programs from several ministries.

```mermaid
flowchart TD
    gov([Government of B.C.])

    gov --> ministry["Organization<br/>type M: Ministry"]
    gov --> crown["Organization<br/>type C: Crown corporation"]
    gov --> agency["Organization<br/>type A: Agency"]
    gov --> premier["Organization<br/>type P: Office of the Premier and Cabinet Office"]
    gov --> leg["Organization<br/>type L: Law enforcement"]
    gov --> other["Organization<br/>type O: Other"]

    ministry --> division["Organizational unit<br/>e.g. a division"]
    division --> branch["Organizational unit<br/>e.g. a branch"]
    branch --> program1["Program<br/>owned by a branch"]
    ministry --> program2["Program<br/>owned by the ministry directly"]

    program1 --> contact["Contact methods<br/>labelled phone, email, mail …"]
    topic{{"Topic<br/>groups programs across ministries"}} -.-> program1
    topic -.-> program2
```

Leadership hangs off the same organizations. A position (such as "Minister of Agriculture") belongs to one organization; an appointment links a person to a position for a period, so a change of holder adds a row and leaves the person and the position alone. A position has at most one office at a time, with a mailing address and contact methods; an organization can also have named offices such as General enquiries.

```mermaid
flowchart TD
    org["Organization"] --> position["Position<br/>title, type, display order"]
    position --> appointment["Appointment<br/>effective date, end date, acting flag"]
    appointment --> person["Person<br/>names only"]
    position --> office["Office<br/>mailing address"]
    org -.-> named["Named office<br/>e.g. General enquiries"]
    office --> methods["Office contact methods<br/>phone, email"]
    named --> methods
```

## Example

Real names from the seed data (see [Seed data](#seed-data) below).

```mermaid
flowchart TD
    gov([Government of B.C.])
    gov --> forests["Ministry of Forests (M)"]
    gov --> health["Ministry of Health (M)"]
    gov --> psel["Ministry of Post-Secondary Education and Labour (M)"]
    gov --> ecc["Ministry of Education and Child Care (M)"]

    forests --> bcws["BC Wildfire Service (unit)"]
    bcws --> p1["Report a wildfire"]
    bcws --> p2["Wildfire information line"]
    bcws --> p3["Burn registration line"]

    health --> healthlink["HealthLink BC (program, no unit)"]
    psel --> studentaid["StudentAid BC (program, no unit)"]
    ecc --> transcripts["Transcripts and certificates (program, no unit)"]

    safety{{"Topic: Public safety and emergency services"}} -.-> p1
    safety -.-> p2
    safety -.-> p3
    healthtopic{{"Topic: Health"}} -.-> healthlink
    education{{"Topic: Education and training"}} -.-> studentaid
    education -.-> transcripts
```

## Seed data

`migrations/seed/afterMigrate__seed_data.sql` is generated from public pages on gov.bc.ca, studentaidbc.ca and healthlinkbc.ca (fetched 2026-12-12) by tooling kept outside the repository. Change the generator, not the SQL. It holds:

- **Ministries:** a main phone and email only where the ministry lists one general line; search terms from the design prototype's topic lists.
- **Topics and programs:** program names, summaries and the urgent and 24-hour flags from a curated list; contact values scraped.
- **Positions and their offices:** real fax numbers on ministers' and deputies' offices are not seeded. A title that starts with "Acting" on gov.bc.ca is stored without the word, as an acting appointment.
- **Office of the Premier:** written by hand from the design prototype and its public page.
- **Named offices:** "General enquiries" where a ministry's own page lists general lines, using that page's labels. Grouped lines (TDD, patient relations) and real media lines are left out. Pages are to find named offices by the exact names "General enquiries" and "Media enquiries", and to show the Service BC fallback for a ministry with none.
- **`ZZ Test ...` rows:** always synthetic, for the non-public, ended, future-dated, nested-unit, acting and vacant cases.

The people are generated: a given name from a fixed pool and a surname from a short list of fake words, chosen by a hash of the position, sharing no word with any name on the source pages or the Office of the Premier page. No real person's name or personal email is seeded, only the reviewed shared and role emails; an email whose local part holds a source-page name is left out (one deputy minister's). The words minister, deputy and parliamentary appear only in position titles and the reviewed office mailboxes.

The swearing-in date is written as `2026-11-20 00:00:00 America/Vancouver`: midnight in Victoria, the offset resolved by the loading database's time zone data (UTC-7 in current data, UTC-8 in winter before). A fixed offset or the bare date would land on another day.

Loading, reloading and refreshing TEST are in the [README](../README.md#seed-data) and [ADR 0020](adr/0020-seed-data-in-previews-and-test.md).

## Tables

| Table | Holds |
|---|---|
| `organization`, `organizational_unit` | Ministries, Crown corporations and other bodies; the units inside them |
| `program` | One contact line, owned by one organization and optionally one unit |
| `topic` | A way in for the public |
| `position` | A seat in an organization |
| `person` | A name |
| `appointment` | A person holding a position, perhaps acting; current from `effective_date` until `end_date`, if set |
| `office` | A position's office, or a named office of an organization |
| `program_topic` | Which topics a program is in |
| `program_contact_method`, `office_contact_method` | A labelled phone number, email or address, in display order |
| `program_search_term`, `topic_search_term`, `organization_search_term` | Plain-language words people search with |
| `position_type`, `contact_method_type`, `user_type`, `audit_action`, `access_outcome`, `access_threshold` | Lookups, never deleted; the last four belong to the access audit |
| `directory_user`, `user_session`, `public_session`, `public_client_quota`, `request_audit`, `access_threshold_event` | The access audit: each audited request, its user and session where there is one, and the limits crossed |

- **Dated tables** (the first seven rows) have `effective_date`, `end_date` and a `public_id`, the only identifier the API uses ([ADR 0018](adr/0018-public-identifiers.md)). They are ended, never deleted ([ADR 0019](adr/0019-effective-dating-no-deletes.md)).
- **Child tables** (topic links, contact methods, search terms) have no dates or `public_id`. They are replaced as a set when their program, topic, organization or office is edited.
- **Access audit tables** store no names, emails or client addresses, only a keyed hash of the address. `request_audit` and `access_threshold_event` are append-only: triggers refuse changes, except setting an event's `alerted_at` once. Nothing deletes user or session rows; idle public sessions will be pruned. See [Audit and security posture](audit-and-security.md), [ADR 0021](adr/0021-audit-and-session-lookup-limits.md) and [ADR 0022](adr/0022-public-sessions-and-client-limits.md).

For columns and keys, read `migrations/sql/`, the full definition, or the SchemaSpy report that `docker compose --profile schemaspy up` writes to `./output`.

## Rules worth knowing

- **Unit cycles.** The database stops a unit being its own parent, but not longer cycles; whatever writes units must.
- **Program owner.** To reorganize, write `organization_id` and `organizational_unit_id` together in one update; contact methods, topics and search terms stay as they are.
- **Topics.** How the public finds programs across ministries, not a minor grouping. A topic is to show only when it is active and has a visible program.
- **Fax.** A fax number is a `phone`-type contact method labelled "Fax". The type is stored so a page need not infer it from the value.
- **Program search.** A case-insensitive contains match on a program's name, description and search terms, and on the name and search terms of its active topics. No ranking, no index. The API never returns search terms.
- **Ministry and office search.** The same match on a public, active organization of type M or P: its name, its type's description (the "group") and its search terms, never its description. Results are one paged list, ministries first. PROD matches name and group only until the production data import brings keywords.
- **Appointments.** An exclusion constraint, which exists only in the migration, rejects overlapping `[effective_date, end_date)` ranges for the same position and `is_acting` value: at most one substantive and one acting holder at a time, and a successor can start the instant a predecessor ends. Show the current acting appointment ahead of the substantive one; a ministry card and the ministry page show only the acting holder while there is one, and the API never returns the substantive holder then.
- **Offices.** A position's office has no stored name: it is the position's title plus "'s office".
- **First deputy.** A ministry card shows the current deputy minister position with the lowest `display_order`; `display_order` covers every position type, in the order gov.bc.ca lists them. The position decides, not its holder: a vacant first position omits the Deputy line and never falls to an associate deputy, while an ended position is skipped.
- **Leader.** Chosen the same way: the first current premier position, otherwise the first current minister position. The position and its appointment must be current, and so must the person on the appointment that decides (the acting one if current, else the substantive). If that person has ended, the position is vacant; the substantive holder is not shown in their place. The ministry page applies the same rule.
- **Ministry page.** Lists the premier, minister, minister of state and deputy minister positions that have a shown holder, in `display_order`, each with its office. A vacant position and its office are omitted.
- **Ending a position** does not end its appointments or its office; whatever ends it must end them too.
