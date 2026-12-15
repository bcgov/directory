-- PROVISIONAL (GPD-30): search keywords for ministries and offices; expect the design to change.
-- Frozen once merged: change it with a new migration, never by editing this file.
-- created_at and updated_at only have defaults: Prisma sets updated_at (@updatedAt); raw SQL updates must set it themselves.

CREATE TABLE directory.organization_search_term (
    organization_id integer NOT NULL REFERENCES directory.organization (id),
    term            text NOT NULL,
    created_at      timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at      timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (organization_id, term),
    CONSTRAINT organization_search_term_term_normalized CHECK (term = lower(term) AND term ~ '^\S(.*\S)?$')
);
