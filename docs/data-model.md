# Directory data model

How the directory organizes government, from the top down to a program contact. The organization and unit tables exist now (provisional, GPD-13); the program tables are planned in GPD-14.

## Hierarchy

Government is the implicit top level. Every organization has a type. Ministries hold a tree of units (divisions, branches and smaller units, to any depth). A program belongs to one organization and, optionally, to one unit in that organization's tree.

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
    branch --> program1["Program (GPD-14)<br/>owned by a branch"]
    ministry --> program2["Program (GPD-14)<br/>owned by the ministry directly"]

    program1 --> contact["Contact methods<br/>labelled phone, email, mail …"]
    topic{{"Topic (GPD-14)<br/>groups programs across ministries"}} -.-> program1
    topic -.-> program2
```

## Example

Fake but realistic: the shape the seed data (GPD-14) will follow.

```mermaid
flowchart TD
    gov([Government of B.C.])
    gov --> forests["Ministry of Forests (M)"]
    gov --> health["Ministry of Health (M)"]

    forests --> bcws["BC Wildfire Service (unit)"]
    bcws --> p1["Report a wildfire"]
    bcws --> p2["Wildfire information line"]
    bcws --> p3["Burn registration line"]

    health --> vsa["Vital Statistics Agency (program, no branch)"]

    safety{{"Topic: Public safety and emergency services"}} -.-> p1
    safety -.-> p2
    safety -.-> p3
    life{{"Topic: Birth, adoption, death, marriage and divorce"}} -.-> vsa
```

## Tables

Solid tables exist in migration `V1.1.0` (GPD-13). Tables marked *planned* come with GPD-14 and may change.

```mermaid
erDiagram
    organization_type ||--o{ organization : "classifies"
    organization ||--o{ organizational_unit : "has"
    organizational_unit |o--o{ organizational_unit : "parent of"
    organization ||--o{ program : "owns (planned)"
    organizational_unit |o--o{ program : "owns, optional (planned)"
    program ||--o{ contact_method : "has (planned)"
    topic }o--o{ program : "groups (planned)"

    organization_type {
        text code PK "M C A P L O"
        text description
    }
    organization {
        int id PK "internal only"
        uuid public_id UK "exposed by the API (ADR 0016)"
        text organization_code UK
        text name
        text organization_type_code FK
        timestamptz effective_date "ADR 0017"
        timestamptz end_date "null = current"
    }
    organizational_unit {
        int id PK "internal only"
        uuid public_id UK
        int organization_id FK
        int parent_id FK "same organization; null = top level"
        text organizational_unit_code
        text name
        timestamptz effective_date
        timestamptz end_date
    }
    program {
        int id PK "planned"
        uuid public_id UK
        int organization_id FK "required"
        int organizational_unit_id FK "optional, same organization"
        text name
        text description
    }
    contact_method {
        int id PK "planned"
        int program_id FK
        text label "e.g. Toll free in B.C."
        text value
        int display_order
    }
    topic {
        int id PK "planned"
        text title
    }
```

Contact columns, visibility flags and timestamps are left out of the table diagram for readability; the migration is the full definition.

## Rules worth knowing

- The API identifies records only by `public_id`; integer ids never leave the server ([ADR 0016](adr/0016-public-identifiers.md)).
- Nothing is deleted. A record applies from `effective_date` until `end_date`, and public reads return only active rows ([ADR 0017](adr/0017-effective-dating-no-deletes.md)).
- A unit's parent must belong to the same organization, and a unit can't be its own parent. Longer cycles are prevented by whatever writes units.
- Organization type descriptions follow the categories on dir.gov.bc.ca's Browse by Organization page; `O` is assumed to cover the Lieutenant-Governor, the Judiciary and the Executive Council.
