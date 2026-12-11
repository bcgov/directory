# Directory data model

The goal is to help people find contact information for government programs without needing to understand any internal organizational structure. Visitors reach a program by searching its name, description, topics and plain-language terms; the organization hierarchy below records who owns and maintains each program, so a reorganization moves one link and leaves search results unchanged.

How the directory organizes government, from the top down to a program contact. The organization, unit and program tables exist now; all are provisional (GPD-13, GPD-14).

## Hierarchy

Government is the implicit top level. Every organization has a type. Ministries hold a tree of units (divisions, branches and smaller units, to any depth). A program belongs to one organization and, optionally, to one unit in that organization's tree. Topics cut across that tree: a program is in any number of topics, and a topic can hold programs from several ministries.

```mermaid
flowchart TD
    gov([Government of B.C.])

    gov --> ministry["Organization<br/>type M: Ministry"]
    gov --> crown["Organization<br/>type C: Crown corporation"]
    gov --> agency["Organization<br/>type A: Public agency"]
    gov --> premier["Organization<br/>type P: Office of the Premier and Cabinet Office"]
    gov --> leg["Organization<br/>type L: Legislative Assembly and independent offices"]
    gov --> other["Organization<br/>type O: Other"]

    ministry --> division["Organizational unit<br/>e.g. a division"]
    division --> branch["Organizational unit<br/>e.g. a branch"]
    branch --> program1["Program<br/>owned by a branch"]
    ministry --> program2["Program<br/>owned by the ministry directly"]

    program1 --> contact["Contact methods<br/>labelled phone, email, mail …"]
    topic{{"Topic<br/>groups programs across ministries"}} -.-> program1
    topic -.-> program2
```

## Example

The invented names in the seed data ([Seed data](#seed-data)); the shape is what real data will follow.

```mermaid
flowchart TD
    gov([Government of B.C.])
    gov --> woodlands["Ministry of Woodlands and Rivers (M)"]
    gov --> wellness["Ministry of Wellness and Recreation (M)"]

    woodlands --> ffs["Forest Fire Service (unit)"]
    ffs --> p1["Report a forest fire"]
    ffs --> p2["Fire information line"]
    ffs --> p3["Fire ban and restrictions line"]

    wellness --> registry["Life Events Registry line (program, no unit)"]

    safety{{"Topic: Public safety and emergency services"}} -.-> p1
    safety -.-> p2
    safety -.-> p3
    recreation{{"Topic: Recreation and outdoors"}} -.-> p3
    life{{"Topic: Birth, adoption, death, marriage and divorce"}} -.-> registry
```

## Tables

| Table | Holds | Public id | Dates | Removed? |
|---|---|---|---|---|
| `organization`, `organizational_unit` | Ministries, Crown corporations and other bodies; the units inside them | yes | `effective_date`, `end_date` | never; ended |
| `program` | One contact line: name, description, urgent and 24-hour flags, one owning organization and optionally one unit | yes | `effective_date`, `end_date` | never; ended |
| `topic` | A way in for the public, such as "Housing and tenancy" | yes | `effective_date`, `end_date` | never; ended |
| `program_topic` | Which topics a program is in | no | no | yes; replaced when the program is edited |
| `program_contact_method` | A labelled phone number, email or address, in display order | no | no | yes; replaced when the program is edited |
| `program_search_term`, `topic_search_term` | Plain-language words people search with, such as "birth certificate" | no | no | yes; replaced when the program or topic is edited |

For the columns and keys, generate the SchemaSpy report from the migrations: `docker compose --profile schemaspy up` writes it to `./output`. The migrations in `migrations/sql/` are the full definition.

## Rules worth knowing

- The API identifies records only by `public_id`; integer ids never leave the server ([ADR 0016](adr/0016-public-identifiers.md)).
- Nothing is deleted. A record applies from `effective_date` until `end_date`, and public reads return only active rows ([ADR 0017](adr/0017-effective-dating-no-deletes.md)).
- A unit's parent must belong to the same organization, and a unit can't be its own parent. Longer cycles are prevented by whatever writes units.
- Organization type descriptions follow the categories on dir.gov.bc.ca's Browse by Organization page; `O` is assumed to cover the Lieutenant-Governor, the Judiciary and the Executive Council.
- A program's owner is a link, not a part of the program. Its organization is required; its unit is optional and must belong to that same organization (a composite foreign key enforces it). To reorganize, write `organization_id` and `organizational_unit_id` together in one update; contact methods, topics and search terms stay as they are.
- Topics are how the public finds programs, so a topic is not a minor grouping. A program can be in several topics, and a topic can hold programs from several ministries. A topic shows when it is active and has at least one visible program.
- Search terms are stored one per row, lower-case with no leading or trailing whitespace (a check constraint enforces it). The API matches on them but does not return them. How the search runs (matching, ranking, indexes) is left to the program contacts search (GPD-15).
- Contact methods are a label and a value in display order, as the Find a Contact page shows them. There is no type column yet, so a page tells an email from a phone number by its `@`. `(program_id, display_order)` is unique and not deferrable: replace a program's methods in one transaction rather than swapping positions.
- `program.description` is required, and `entry_is_public` defaults to false, as on the other tables.
- Contact methods, search terms and topic links have no dates of their own. They are replaced when their program or topic is edited, and only `program` and `topic` are ended.

## Seed data

`migrations/seed/R__fake_seed_data.sql` loads invented ministries, units, topics and programs so the program contacts search has something realistic to show: three ministries and a Crown corporation, a three-level unit tree, nine topics and eighteen programs with search terms and contact methods. It also has rows that are non-public, ended or not yet effective, to exercise the visibility flag and the active-row filter, and one public program owned by a non-public unit so GPD-15 has to decide whether the owner's flag hides it.

Everything in it is fake: invented names, phone numbers from 555-0100 to 555-0199, `.example` email addresses. A check at the end of the file fails the migration if any seeded text has another run of three or more digits (area codes and the sample mailbox excepted), a postal code other than the sample `V0V 0V0`, `gov.bc.ca`, or an email, URL or domain that is not on `.example`. It guards against slips and is not a privacy review.

The seed loads only when a developer runs the local Docker stack (`docker compose up`); no deployed environment loads it. [ADR 0018](adr/0018-fake-seed-data-local-only.md) explains how. The rules for editing the file are in its header.
