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

Real names from the seed data (`migrations/seed/afterMigrate__seed_data.sql`, loaded by `docker compose up`, in PR previews and in TEST).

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

- all 18 ministries with name, description and URL; a main phone and email only where the ministry lists one general line (two of these are also a deputy minister's office line).
- 10 topics and 21 programs, each owned by its responsible ministry, with labelled contact methods and plain-language search terms. One real unit, the BC Wildfire Service, owns the three wildfire lines.
- rows named `ZZ Test ...` (555-01xx phones, `.example` emails), which exist to exercise the non-public, ended, future-dated and nested-unit cases.
- 68 positions across the 18 ministries (18 ministers, 6 ministers of state, 32 deputy ministers, 12 parliamentary secretaries), in the order gov.bc.ca lists them, each held by a generated person from 2026-11-20 with no end date. 34 of them have an office: 29 with a mailing address, and 58 phone and email contact methods across them (fax numbers are not seeded). The premier type exists but no premier is seeded. The two titles that start with "Acting" on gov.bc.ca are stored without the word and marked as acting appointments.

The people are generated and never real: given names are drawn from a fixed pool and surnames from a short list of obviously fake words (Sample, Example, Testperson and similar), by a hash of the position, and a name shares no word with any name on the source pages. Office phones, role mailboxes and addresses are the public ones from gov.bc.ca. An email whose local part holds a source-page name is left out (one deputy minister's). The effective date is written as `2026-11-20 00:00:00 America/Vancouver`: midnight in Victoria, with the offset resolved by the loading database's own time zone data (B.C. is UTC-7 in current data and was UTC-8 in winter before). A fixed offset or the bare date would land on another day.

The file is generated: change the generator, not the SQL. Its rules are no real person's name or personal email (only the reviewed shared and role emails), `ZZ Test ...` rows stay synthetic, and the words minister, deputy and parliamentary appear only in position titles and the reviewed office mailboxes.

It is a Flyway `afterMigrate` callback in its own location, `migrations/seed/`, which the migrations image holds at `/flyway/seed`. It loads in local Docker, PR previews and TEST, and never in PROD; the deploy switches it on through `FLYWAY_LOCATIONS`, and the SQL refuses any zone that is not `local`, `test` or a pull request number ([ADR 0020](adr/0020-seed-data-in-previews-and-test.md)). It loads in one transaction under an advisory lock, so two pods starting together load it once, and a failed row-count check leaves nothing behind. It loads only into a database with no organization, topic or person rows. When it finds the seed already there it does nothing, and when it finds other rows it logs a warning and does nothing. Turning the switch off later does not remove loaded rows. A database seeded before the ministry positions existed, or before the fake surnames, keeps its old seed until it is reset: `docker compose down -v` locally, and a reset of the database in TEST (see the README).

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
| `program_search_term`, `topic_search_term` | Plain-language words people search with, such as "birth certificate" | no | no | yes; replaced when the program or topic is edited |

For the columns and keys, generate the SchemaSpy report from the migrations: `docker compose --profile schemaspy up` writes it to `./output`. The migrations in `migrations/sql/` are the full definition.

## Rules worth knowing

- The API identifies records only by `public_id`; integer ids never leave the server ([ADR 0018](adr/0018-public-identifiers.md)).
- Nothing is deleted. A record applies from `effective_date` until `end_date`, and public reads return only active rows ([ADR 0019](adr/0019-effective-dating-no-deletes.md)).
- A unit's parent must belong to the same organization, and a unit can't be its own parent. Longer cycles are prevented by whatever writes units.
- Organization type descriptions follow the categories on dir.gov.bc.ca's Browse by Organization page. `A` (Agency) and `L` (Law enforcement) are confirmed, and V1.3.0 updates the provisional wording from V1.1.0; `O` is assumed to cover the Lieutenant-Governor, the Judiciary and the Executive Council.
- A program's owner is a link, not a part of the program. Its organization is required; its unit is optional and must belong to that same organization (a composite foreign key enforces it). To reorganize, write `organization_id` and `organizational_unit_id` together in one update; contact methods, topics and search terms stay as they are.
- Topics are how the public finds programs, so a topic is not a minor grouping. A program can be in several topics, and a topic can hold programs from several ministries. A topic shows when it is active and has at least one visible program.
- Search terms are stored one per row, lower-case with no leading or trailing whitespace (a check constraint enforces it). The API matches on them but does not return them. The program contacts search (GPD-15) is a case-insensitive contains match on a program's name, description and search terms, and on the name and search terms of its active topics. It does no ranking and uses no index.
- Contact methods are a label and a value in display order, as the Find a Contact page shows them. Each also has a required type from the `contact_method_type` lookup (phone, email, mail or web), so a page does not have to infer it from the value; the label stays free text. `(program_id, display_order)` is unique and not deferrable: replace a program's methods in one transaction rather than swapping positions.
- `program.description` is required, and `entry_is_public` defaults to false, as on the other tables.
- A position has one substantive holder and one acting holder at a time. A database exclusion constraint on `appointment` rejects an overlapping `[effective_date, end_date)` range for the same position and the same `is_acting` value, so an acting appointment can cover a substantive one, and a successor can start at the instant the predecessor ends. When a position has both, show the current acting appointment ahead of the substantive one (the display is GPD-32). To change holders, end the current appointment and add a new one; the person and the position are untouched. Prisma can't express the constraint, so it exists only in the migration.
- A position has one current office, and an organization has one current office per name, enforced the same way. An office is either a position's (its name, the position's title plus "'s office", and its organization come from the position and are not stored) or a named office of an organization, never both; a check constraint enforces it. A changed office is ended and a new row added.
- These constraints need the `btree_gist` extension, created by the V1.3.0 migration in the `public` schema. The local `postgres:17` image has it; on the OpenShift Spilo 17 image it is allowed by the image's extension whitelist, which the first deploy of this migration confirms.
- The first deputy on a ministry card is the position with the lowest `display_order` among a ministry's current deputy ministers (ties broken by `id`). `display_order` covers every position type in the ministry, in the order gov.bc.ca lists them.
- Ending a position does not end its appointments or its office; whatever ends the position must end them too.
- Contact methods, search terms and topic links have no dates of their own. They are replaced when their program, topic or office is edited, and only the dated tables are ended.
