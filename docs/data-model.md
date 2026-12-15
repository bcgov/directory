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

`migrations/seed/afterMigrate__seed_data.sql` is generated from public pages on gov.bc.ca, studentaidbc.ca and healthlinkbc.ca (fetched 2026-12-12) by tooling kept outside the repository. Program names, summaries and the urgent and 24-hour flags come from a curated list; contact values are scraped. It holds:

- all 18 ministries with name, description and URL; a main phone and email only where the ministry lists one general line (two of these are also a deputy minister's office line). Each has plain-language search terms (81 in all, from the design prototype's topic lists), such as "farming" and "food" for Agriculture.
- 10 topics and 21 programs, each owned by its responsible ministry, with labelled contact methods and plain-language search terms. One real unit, the BC Wildfire Service, owns the three wildfire lines.
- rows named `ZZ Test ...` (555-01xx phones, `.example` emails), which exist to exercise the non-public, ended, future-dated and nested-unit cases. Every `ZZ Test` organization and program has the search term `zz test`; the organizations include a public office (type P) and a non-public ministry for ministry search, and two public ministries for the leadership rules (below).
- 68 positions across the 18 ministries (18 ministers, 6 ministers of state, 32 deputy ministers, 12 parliamentary secretaries), in the order gov.bc.ca lists them, each held by a generated person from 2026-11-20 with no end date. 34 of them have an office: 29 with a mailing address, and 58 phone and email contact methods across them (real fax numbers on ministers' and deputies' offices are not seeded). The two titles that start with "Acting" on gov.bc.ca are stored without the word and marked as acting appointments.
- the Office of the Premier (type P, code `PREM`), written by hand from the design prototype and the public Office of the Premier page rather than scraped: its name and page URL, four search terms (premier, cabinet, government priorities, public service), three positions (the Premier and two deputy ministers, one of them the Deputy Minister to the Premier, Cabinet Secretary and Head of the Public Service) and the Premier's role mailbox. The holders are generated like everyone else.
- a named office, "General enquiries", on five ministries (Agriculture, Children and Family Development, Post-Secondary Education and Labour, Social Development, Transportation and Infrastructure), holding the lines their own page lists under the page's labels: telephone, local, email, a mailing address, and Transportation's fax. Service BC's lines and the grouped lines (Social Development's two TDD numbers, Health's patient relations lines) are left out, so the other 13 ministries have none and show the Service BC fallback. Two of the five telephones are also a deputy minister's office line, as noted above. No real "Media enquiries" office is seeded. "General enquiries" and "Media enquiries" are the names pages look named offices up by.
- two public type M ministries that exercise the leadership rules, with the search term `zz test`, 555-01xx phones and `.example` emails. `ZZ Test Ministry (acting)` has a minister with a substantive and an acting holder, a minister of state, a parliamentary secretary, and a first deputy position held only by an acting person, whose office has an ended, a current and a future row; it also has both named offices ("General enquiries" with an ended and a current row, and "Media enquiries"). `ZZ Test Ministry (vacant)` has an ended minister position (which deliberately still has an open appointment), a minister position with a predecessor, a current holder and a successor, a vacant first deputy position with only an ended and a future appointment, and four associate deputy positions with an office that has only ended and future rows, an ended person, a future-dated person and a future-dated position; its named offices have only an ended row and only a future row. Dates that are not current are 2000-01-01 to 2011-01-01 or 2099-01-01, and the cabinet's day (2026-11-20) where one row hands over to the next.

In all, the seed holds 27 organizations, 83 positions (1 premier, 21 ministers, 7 ministers of state, 41 deputy ministers, 13 parliamentary secretaries), 87 people and 87 appointments (4 acting), and 51 offices (10 named) with 87 contact methods (47 phone, 40 email; 32 offices have a mailing address).

The people are generated and never real: given names are drawn from a fixed pool and surnames from a short list of obviously fake words (Sample, Example, Testperson and similar), by a hash of the position, and a name shares no word with any name on the source pages or on the Office of the Premier page (the latter's names are read from a local file that is not committed, for the check only). Office phones, role mailboxes and addresses are the public ones from gov.bc.ca. An email whose local part holds a source-page name is left out (one deputy minister's). The effective date is written as `2026-11-20 00:00:00 America/Vancouver`: midnight in Victoria, with the offset resolved by the loading database's own time zone data (B.C. is UTC-7 in current data and was UTC-8 in winter before). A fixed offset or the bare date would land on another day.

The file is generated: change the generator, not the SQL. Its rules are no real person's name or personal email (only the reviewed shared and role emails), `ZZ Test ...` rows stay synthetic, and the words minister, deputy and parliamentary appear only in position titles and the reviewed office mailboxes (the `ZZ Test` ones included).

How it loads, how to reload it and how TEST is refreshed are in the [README](../README.md#seed-data) and [ADR 0020](adr/0020-seed-data-in-previews-and-test.md).

## Tables

| Table | Holds | Public id | Dates | Removed? |
|---|---|---|---|---|
| `organization`, `organizational_unit` | Ministries, Crown corporations and other bodies; the units inside them | yes | `effective_date`, `end_date` | never; ended |
| `program` | One contact line: name, description, urgent and 24-hour flags, one owning organization and optionally one unit | yes | `effective_date`, `end_date` | never; ended |
| `topic` | A way in for the public, such as "Housing and tenancy" | yes | `effective_date`, `end_date` | never; ended |
| `program_topic` | Which topics a program is in | no | no | yes; replaced when the program is edited |
| `contact_method_type` | The kinds of contact method: phone, email, mail, web | no | no | never; a lookup |
| `position_type` | The kinds of position: premier, minister, minister of state, deputy minister, parliamentary secretary | no | no | never; a lookup |
| `position` | A seat in an organization, such as "Minister of Agriculture", with a type, an optional unit and a display order | yes | `effective_date`, `end_date` | never; ended |
| `person` | A name; GPD-16 adds the employee fields | yes | `effective_date`, `end_date` | never; ended |
| `appointment` | A person holding a position for a period, with an acting flag; no `end_date` means current | yes | `effective_date`, `end_date` | never; ended |
| `office` | A position's office, or a named office of an organization, with a mailing address | yes | `effective_date`, `end_date` | never; ended |
| `office_contact_method` | A labelled phone number or email for an office, in display order | no | no | yes; replaced when the office is edited |
| `program_contact_method` | A labelled phone number, email or address, in display order | no | no | yes; replaced when the program is edited |
| `program_search_term`, `topic_search_term`, `organization_search_term` | Plain-language words people search with, such as "birth certificate" or "farming" | no | no | yes; replaced when the program, topic or organization is edited |
| `user_type`, `audit_action`, `access_outcome`, `access_threshold` | Lookups for the access audit: IDIR or BC Services Card; what a request did, and whether it counts as a lookup; its outcome; the limits | no | no | never; lookups |
| `directory_user` | A signed-in person per identity provider: user type and token identifier, first and last seen. No names or emails. | yes | no | never |
| `user_session` | One Keycloak SSO session (`sid`): lookup count and the limit in force when it started | no | no | never |
| `request_audit` | One row per signed-in request: action, outcome, route template, status, profile viewed | no | no | never; append-only (a trigger refuses changes) |
| `access_threshold_event` | Each limit or threshold a user crossed, with the value in force | no | no | never; append-only except `alerted_at` |
| `public_session` | One public (not signed-in) browser session, from the API's cookie: a keyed hash of the client address, lookup count and limit. Never the address itself. | no | no | never |
| `public_client_quota` | Per hashed client address and hour: public sessions started and requests made | no | no | never; prune old hours |

The access audit tables (V1.4.0) are described in [Audit and security posture](audit-and-security.md), [ADR 0021](adr/0021-audit-and-session-lookup-limits.md) (signed in) and [ADR 0022](adr/0022-public-sessions-and-client-limits.md) (public).

For the columns and keys, generate the SchemaSpy report from the migrations: `docker compose --profile schemaspy up` writes it to `./output`. The migrations in `migrations/sql/` are the full definition.

## Rules worth knowing

- The API identifies records only by `public_id`; integer ids never leave the server ([ADR 0018](adr/0018-public-identifiers.md)).
- Nothing is deleted. A record applies from `effective_date` until `end_date`, and public reads return only active rows ([ADR 0019](adr/0019-effective-dating-no-deletes.md)).
- A unit's parent must belong to the same organization, and a unit can't be its own parent. Longer cycles are prevented by whatever writes units.
- Organization type descriptions follow the categories on dir.gov.bc.ca's Browse by Organization page. `A` (Agency) and `L` (Law enforcement) are confirmed, and V1.3.0 updates the provisional wording from V1.1.0; `O` is assumed to cover the Lieutenant-Governor, the Judiciary and the Executive Council.
- A program's owner is a link, not a part of the program. Its organization is required; its unit is optional and must belong to that same organization (a composite foreign key enforces it). To reorganize, write `organization_id` and `organizational_unit_id` together in one update; contact methods, topics and search terms stay as they are.
- Topics are how the public finds programs, so a topic is not a minor grouping. A program can be in several topics, and a topic can hold programs from several ministries. A topic shows when it is active and has at least one visible program.
- Search terms are stored one per row, lower-case with no leading or trailing whitespace (a check constraint enforces it). The API matches on them but does not return them. The program contacts search (GPD-15) is a case-insensitive contains match on a program's name, description and search terms, and on the name and search terms of its active topics. It does no ranking and uses no index.
- Ministry and office search (GPD-30) is the same kind of match on a public, active organization of type M or P: its name, its type's description (the "group", such as "Office of the Premier and Cabinet Office") and its `organization_search_term` rows, never its description. Results are ministries first, then programs, one paged list. Keywords reach production with the production data import; the seed does not load there (ADR 0020), so until then PROD matches name and group only.
- A fax number is a `phone`-type contact method labelled "Fax"; there is no separate fax type.
- Contact methods are a label and a value in display order, as the Find a Contact page shows them. Each also has a required type from the `contact_method_type` lookup (phone, email, mail or web), so a page does not have to infer it from the value; the label stays free text. `(program_id, display_order)` is unique and not deferrable: replace a program's methods in one transaction rather than swapping positions.
- `program.description` is required, and `entry_is_public` defaults to false, as on the other tables.
- A position has one substantive holder and one acting holder at a time. A database exclusion constraint on `appointment` rejects an overlapping `[effective_date, end_date)` range for the same position and the same `is_acting` value, so an acting appointment can cover a substantive one, and a successor can start at the instant the predecessor ends. When a position has both, show the current acting appointment ahead of the substantive one. A ministry card shows only the acting holder while there is one (GPD-32). To change holders, end the current appointment and add a new one; the person and the position are untouched. Prisma can't express the constraint, so it exists only in the migration.
- A position has one current office, and an organization has one current office per name, enforced the same way. An office is either a position's (its name, the position's title plus "'s office", and its organization come from the position and are not stored) or a named office of an organization, never both; a check constraint enforces it. A changed office is ended and a new row added.
- These constraints need the `btree_gist` extension, created by the V1.3.0 migration in the `public` schema. The local `postgres:17` image has it; on the OpenShift Spilo 17 image it is allowed by the image's extension whitelist, which the first deploy of this migration confirms.
- The first deputy on a ministry card is the position with the lowest `display_order` among a ministry's current deputy ministers (ties broken by `id`). The position decides, not its holder: a vacant first position omits the Deputy line and never falls to an associate deputy, while an ended position is skipped. The leader line follows the same rule: the first current premier position if there is one, otherwise the first current minister position. The position, its appointment and the person must each be current (ADR 0019). `display_order` covers every position type in the ministry, in the order gov.bc.ca lists them.
- Ending a position does not end its appointments or its office; whatever ends the position must end them too.
- Contact methods, search terms and topic links have no dates of their own. They are replaced when their program, topic or office is edited, and only the dated tables are ended.
