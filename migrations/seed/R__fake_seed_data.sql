-- FAKE SEED DATA (GPD-14) for local Docker development only. No deployed environment loads it:
-- the migrations image does not contain this folder, and Flyway reads it only when FLYWAY_LOCATIONS names
-- filesystem:/flyway/seed, which only docker-compose.yml sets (ADR 0018).
--
-- Everything is invented: made-up names, phone numbers from 555-0100 to 555-0199, .example emails and URLs.
-- The closing check fails the migration if any seeded text value has: a run of three or more digits (digits may be
-- joined by up to two non-letter characters) other than those phone numbers and the sample mailbox; a postal
-- code other than V0V 0V0; gov.bc.ca; an email address, URL or domain name with a common TLD that is not .example.
-- It is a guard against slips, not a privacy review: a number spelled in words or split by letters is not caught.
--
-- Rules for editing this file:
--  * It is repeatable: Flyway re-runs it when it changes, so every write is an upsert on public_id.
--  * Never remove a row. To retire one, give it an end_date (later than its effective_date) in the lifecycle
--    section; a removed row would stay as it was in existing databases.
--  * An organizational unit's organization is fixed. To change ownership, end the unit and add a replacement.
--  * Contact methods, search terms and topic links of the listed programs and topics belong to this file:
--    they are deleted and re-inserted on every run, so manual additions to them do not survive.
--  * Rows that are not listed here (for example hand-made organizations) are never touched.
--  * A later migration that changes a seeded column must update this file in the same change.

-- Staging lists: `key` ties them together; the real tables are keyed by the fixed public_id.

CREATE TEMPORARY TABLE seed_organization (
    key                    text PRIMARY KEY,
    public_id              uuid NOT NULL UNIQUE,
    organization_code      text NOT NULL UNIQUE,
    name                   text NOT NULL,
    description            text,
    organization_type_code text NOT NULL,
    telephone_area_code    text,
    telephone              text,
    fax_area_code          text,
    fax                    text,
    mail_address1          text,
    mail_city              text,
    mail_postal_code       text,
    url                    text,
    email                  text,
    entry_is_public        boolean NOT NULL DEFAULT true,
    effective_date         timestamptz NOT NULL DEFAULT '2020-01-01T00:00:00Z',
    end_date               timestamptz
) ON COMMIT DROP;

CREATE TEMPORARY TABLE seed_unit (
    key                 text PRIMARY KEY,
    public_id           uuid NOT NULL UNIQUE,
    organization_key    text NOT NULL REFERENCES seed_organization (key),
    parent_key          text REFERENCES seed_unit (key),
    depth               integer,
    code                text NOT NULL,
    name                text NOT NULL,
    description         text,
    telephone_area_code text,
    telephone           text,
    non_standard_phone  text,
    email               text,
    url                 text,
    entry_is_public     boolean NOT NULL DEFAULT true,
    effective_date      timestamptz NOT NULL DEFAULT '2020-01-01T00:00:00Z',
    end_date            timestamptz
) ON COMMIT DROP;

CREATE TEMPORARY TABLE seed_topic (
    key            text PRIMARY KEY,
    public_id      uuid NOT NULL UNIQUE,
    name           text NOT NULL,
    effective_date timestamptz NOT NULL DEFAULT '2020-01-01T00:00:00Z',
    end_date       timestamptz
) ON COMMIT DROP;

CREATE TEMPORARY TABLE seed_topic_term (
    topic_key text NOT NULL REFERENCES seed_topic (key),
    term      text NOT NULL,
    PRIMARY KEY (topic_key, term)
) ON COMMIT DROP;

CREATE TEMPORARY TABLE seed_program (
    key              text PRIMARY KEY,
    public_id        uuid NOT NULL UNIQUE,
    organization_key text NOT NULL REFERENCES seed_organization (key),
    unit_key         text REFERENCES seed_unit (key),
    name             text NOT NULL,
    description      text NOT NULL,
    is_urgent        boolean NOT NULL DEFAULT false,
    is_available_24h boolean NOT NULL DEFAULT false,
    entry_is_public  boolean NOT NULL DEFAULT true,
    effective_date   timestamptz NOT NULL DEFAULT '2020-01-01T00:00:00Z',
    end_date         timestamptz
) ON COMMIT DROP;

CREATE TEMPORARY TABLE seed_program_topic (
    program_key text NOT NULL REFERENCES seed_program (key),
    topic_key   text NOT NULL REFERENCES seed_topic (key),
    PRIMARY KEY (program_key, topic_key)
) ON COMMIT DROP;

CREATE TEMPORARY TABLE seed_program_term (
    program_key text NOT NULL REFERENCES seed_program (key),
    term        text NOT NULL,
    PRIMARY KEY (program_key, term)
) ON COMMIT DROP;

CREATE TEMPORARY TABLE seed_contact_method (
    program_key   text NOT NULL REFERENCES seed_program (key),
    display_order integer NOT NULL,
    label         text NOT NULL,
    value         text NOT NULL,
    PRIMARY KEY (program_key, display_order)
) ON COMMIT DROP;

INSERT INTO seed_organization
    (key, public_id, organization_code, name, description, organization_type_code,
     telephone_area_code, telephone, fax_area_code, fax, mail_address1, mail_city, mail_postal_code, url, email)
VALUES
    ('wellness', 'a1000000-0000-4000-8000-000000000001', 'SEED-WELLNESS', 'Ministry of Wellness and Recreation',
     'Health services, wellness programs and recreation grants.', 'M',
     '250', '555-0101', '250', '555-0102', 'PO Box 0000 Stn Sample', 'Sampleton', 'V0V 0V0',
     'https://wellness.example', 'info@wellness.example'),
    ('woodlands', 'a1000000-0000-4000-8000-000000000002', 'SEED-WOODLANDS', 'Ministry of Woodlands and Rivers',
     'Forests, fire services, rivers and flood response.', 'M',
     '604', '555-0103', NULL, NULL, NULL, NULL, NULL,
     'https://woodlands.example', 'info@woodlands.example'),
    ('homes', 'a1000000-0000-4000-8000-000000000003', 'SEED-HOMES', 'Ministry of Homes and Neighbourhoods',
     'Housing, tenancy and neighbourhood supports.', 'M',
     '250', '555-0104', NULL, NULL, NULL, NULL, NULL,
     'https://homes.example', 'info@homes.example'),
    ('lantern', 'a1000000-0000-4000-8000-000000000004', 'SEED-LANTERN', 'Coastal Lantern Corporation',
     'Invented Crown corporation that supplies electricity.', 'C',
     '604', '555-0105', NULL, NULL, NULL, NULL, NULL,
     'https://lantern.example', 'info@lantern.example'),
    ('planning', 'a1000000-0000-4000-8000-000000000005', 'SEED-PLANNING', 'Office of Provisional Planning',
     'Not yet approved for the public directory.', 'O',
     '250', '555-0106', NULL, NULL, NULL, NULL, NULL,
     'https://planning.example', 'info@planning.example'),
    ('retired', 'a1000000-0000-4000-8000-000000000006', 'SEED-RETIRED', 'Ministry of Retired Services',
     'Closed. Its remaining records are held elsewhere.', 'M',
     '250', '555-0107', NULL, NULL, NULL, NULL, NULL,
     'https://retired.example', 'info@retired.example'),
    ('pathways', 'a1000000-0000-4000-8000-000000000007', 'SEED-PATHWAYS', 'Ministry of Future Pathways',
     'Starts in the future, so it is not shown yet.', 'M',
     '250', '555-0108', NULL, NULL, NULL, NULL, NULL,
     'https://pathways.example', 'info@pathways.example');

INSERT INTO seed_unit
    (key, public_id, organization_key, parent_key, code, name, description,
     telephone_area_code, telephone, non_standard_phone, email, url)
VALUES
    ('fire_service', 'b1000000-0000-4000-8000-000000000001', 'woodlands', NULL, 'SEED-FFS', 'Forest Fire Service',
     'Fire detection, reporting and information.', '250', '555-0110', NULL, 'fire@woodlands.example', NULL),
    ('fire_centre', 'b1000000-0000-4000-8000-000000000002', 'woodlands', 'fire_service', 'SEED-FRC', 'Fire Reporting Centre',
     'Takes reports of fires and smoke.', NULL, NULL, NULL, NULL, NULL),
    ('burn_desk', 'b1000000-0000-4000-8000-000000000003', 'woodlands', 'fire_centre', 'SEED-BPD', 'Burn Permits Desk',
     'Issues open burning permits.', NULL, NULL, NULL, NULL, NULL),
    ('flood_watch', 'b1000000-0000-4000-8000-000000000004', 'woodlands', NULL, 'SEED-RFW', 'Rivers and Flood Watch Branch',
     'Monitors river levels and flood hazards.', NULL, NULL, NULL, 'floodwatch@woodlands.example', NULL),
    ('pilot_office', 'b1000000-0000-4000-8000-000000000005', 'woodlands', NULL, 'SEED-SPO', 'Seedling Pilot Office',
     'A closed pilot.', NULL, NULL, NULL, NULL, NULL),
    ('health_line', 'b1000000-0000-4000-8000-000000000006', 'wellness', NULL, 'SEED-HLB', 'Health Line Branch',
     'Telephone health advice and crisis support.', '250', '555-0111', NULL, NULL, 'https://wellness.example/health-line'),
    ('rec_grants', 'b1000000-0000-4000-8000-000000000007', 'wellness', NULL, 'SEED-RGB', 'Recreation Grants Branch',
     'Funds community recreation.', NULL, NULL, NULL, NULL, NULL),
    ('planning_unit', 'b1000000-0000-4000-8000-000000000008', 'wellness', NULL, 'SEED-IPU', 'Internal Planning Unit',
     'Internal; not shown in the public directory.', NULL, NULL, NULL, NULL, NULL),
    ('tenancy', 'b1000000-0000-4000-8000-000000000009', 'homes', NULL, 'SEED-THB', 'Tenancy Help Branch',
     'Helps renters and landlords.', '604', '555-0112', NULL, NULL, NULL),
    ('customer_care', 'b1000000-0000-4000-8000-000000000010', 'lantern', NULL, 'SEED-CCC', 'Customer Care Centre',
     'Customer service and outage reporting.', NULL, NULL, '1-800-555-0119', NULL, NULL),
    ('closure_office', 'b1000000-0000-4000-8000-000000000011', 'retired', NULL, 'SEED-RCO', 'Records Closure Office',
     'Closed with its ministry.', NULL, NULL, NULL, NULL, NULL);

INSERT INTO seed_topic (key, public_id, name) VALUES
    ('health', 'c1000000-0000-4000-8000-000000000001', 'Health'),
    ('housing', 'c1000000-0000-4000-8000-000000000002', 'Housing and tenancy'),
    ('safety', 'c1000000-0000-4000-8000-000000000003', 'Public safety and emergency services'),
    ('life_events', 'c1000000-0000-4000-8000-000000000004', 'Birth, adoption, death, marriage and divorce'),
    ('environment', 'c1000000-0000-4000-8000-000000000005', 'Environmental protection and sustainability'),
    ('family', 'c1000000-0000-4000-8000-000000000006', 'Family and social supports'),
    ('recreation', 'c1000000-0000-4000-8000-000000000007', 'Recreation and outdoors'),
    ('storm_grants', 'c1000000-0000-4000-8000-000000000008', 'Storm recovery grants'),
    ('climate', 'c1000000-0000-4000-8000-000000000009', 'Climate adaptation');

INSERT INTO seed_topic_term (topic_key, term)
SELECT t.key, trim(term)
FROM (VALUES
    ('health', 'health, doctor, medical, hospital, clinic'),
    ('housing', 'rent, landlord, eviction, tenant, housing'),
    ('safety', 'emergency, evacuation, disaster, fire, flood'),
    ('life_events', 'birth, death, marriage, divorce, adoption, certificate'),
    ('environment', 'environment, pollution, air quality, burning, recycling'),
    ('family', 'family, income support, child care, benefits, disability'),
    ('recreation', 'parks, camping, hiking, recreation, outdoors'),
    ('storm_grants', 'storm, grant'),
    ('climate', 'climate, heat, drought')
) AS t(key, terms), regexp_split_to_table(t.terms, ',') AS term;

INSERT INTO seed_program (key, public_id, organization_key, unit_key, name, description, is_urgent, is_available_24h) VALUES
    ('life_events', 'd1000000-0000-4000-8000-000000000001', 'wellness', NULL, 'Life Events Registry line',
     'Certificates and records for births, deaths, marriages and legal name changes.', false, false),
    ('fire_report', 'd1000000-0000-4000-8000-000000000002', 'woodlands', 'fire_service', 'Report a forest fire',
     'Report a forest fire, heavy smoke or unsafe burning, any time of day.', true, true),
    ('fire_info', 'd1000000-0000-4000-8000-000000000003', 'woodlands', 'fire_service', 'Fire information line',
     'Questions about current fires, smoke and evacuation notices.', false, false),
    ('fire_bans', 'd1000000-0000-4000-8000-000000000004', 'woodlands', 'fire_service', 'Fire ban and restrictions line',
     'Where campfires and open burning are restricted.', false, false),
    ('burn_permits', 'd1000000-0000-4000-8000-000000000005', 'woodlands', 'burn_desk', 'Open burning permit line',
     'Permits and registration for open burning and slash burns.', false, false),
    ('flood_hazard', 'd1000000-0000-4000-8000-000000000006', 'woodlands', 'flood_watch', 'Flood hazard reporting line',
     'Report flooding, a washed-out road or a river hazard.', true, false),
    ('nurse_line', 'd1000000-0000-4000-8000-000000000007', 'wellness', 'health_line', 'Nurse advice line',
     'Speak to a nurse about symptoms and when to seek care, any time of day.', false, true),
    ('medication', 'd1000000-0000-4000-8000-000000000008', 'wellness', NULL, 'Medication coverage line',
     'Prescription coverage, deductibles and enrolment questions. Weekdays during business hours.', false, false),
    ('crisis', 'd1000000-0000-4000-8000-000000000009', 'wellness', 'health_line', 'Wellness crisis line',
     'Talk to a trained responder when you or someone you know is in distress.', true, true),
    ('rec_grants', 'd1000000-0000-4000-8000-000000000010', 'wellness', 'rec_grants', 'Community recreation grants',
     'Funding for local recreation facilities and programs.', false, false),
    ('tenancy', 'd1000000-0000-4000-8000-000000000011', 'homes', 'tenancy', 'Tenancy help line',
     'Rules for renters and landlords, deposits, rent increases and evictions.', false, false),
    ('rent_supplement', 'd1000000-0000-4000-8000-000000000012', 'homes', NULL, 'Rent supplement office',
     'Monthly help with rent for low-income households.', false, false),
    ('power_outage', 'd1000000-0000-4000-8000-000000000013', 'lantern', 'customer_care', 'Power outage and downed line reporting',
     'Report an outage or a downed power line, any time of day.', false, true),
    ('provider_line', 'd1000000-0000-4000-8000-000000000014', 'wellness', NULL, 'Provider enquiries line',
     'For health care providers. Not yet approved for the public directory.', false, false),
    ('storm_grants', 'd1000000-0000-4000-8000-000000000015', 'woodlands', NULL, 'Storm recovery grant line',
     'Grants for storm damage repair. The program has closed.', false, false),
    ('climate_advice', 'd1000000-0000-4000-8000-000000000016', 'woodlands', NULL, 'Climate adaptation advice line',
     'Advice on heat, drought and wildfire readiness for local governments.', false, false),
    ('service_planning', 'd1000000-0000-4000-8000-000000000017', 'wellness', 'planning_unit', 'Service planning enquiries',
     'Questions about regional service planning and wait times.', false, false),
    ('archived_records', 'd1000000-0000-4000-8000-000000000018', 'retired', 'closure_office', 'Archived records enquiries',
     'Closed. Records of the retired ministry are held elsewhere.', false, false);

INSERT INTO seed_program_topic (program_key, topic_key)
SELECT p.key, trim(topic)
FROM (VALUES
    ('life_events', 'life_events'),
    ('fire_report', 'safety'),
    ('fire_info', 'safety'),
    ('fire_bans', 'safety, recreation'),
    ('burn_permits', 'environment'),
    ('flood_hazard', 'safety'),
    ('nurse_line', 'health'),
    ('medication', 'health'),
    ('crisis', 'health, family'),
    ('rec_grants', 'recreation'),
    ('tenancy', 'housing'),
    ('rent_supplement', 'housing, family'),
    ('power_outage', 'safety'),
    ('provider_line', 'health'),
    ('storm_grants', 'storm_grants'),
    ('climate_advice', 'climate'),
    ('service_planning', 'family'),
    ('archived_records', 'life_events')
) AS p(key, topics), regexp_split_to_table(p.topics, ',') AS topic;

INSERT INTO seed_program_term (program_key, term)
SELECT p.key, trim(term)
FROM (VALUES
    ('life_events', 'birth certificate, death certificate, marriage licence, marriage certificate, name change, change my name, vital records'),
    ('fire_report', 'wildfire, forest fire, smoke, report a fire, unsafe burning'),
    ('fire_info', 'fire update, fire danger, smoke forecast, evacuation order, wildfire status'),
    ('fire_bans', 'campfire ban, fire ban, fire restrictions, campfire'),
    ('burn_permits', 'burn permit, open burning, brush burning, slash burn, burn registration'),
    ('flood_hazard', 'flood, high water, river level, washout, sandbags'),
    ('nurse_line', 'nurse, symptoms, sick, health advice, fever, rash'),
    ('medication', 'prescription, medication, drug coverage, pharmacy, deductible'),
    ('crisis', 'crisis, mental health, distress, counselling, talk to someone'),
    ('rec_grants', 'recreation grant, community grant, sports funding'),
    ('tenancy', 'rent, landlord, eviction, tenant, security deposit, rent increase, renting'),
    ('rent_supplement', 'rent supplement, housing benefit, affordable housing, subsidized housing'),
    ('power_outage', 'power outage, blackout, downed power line, electricity, hydro'),
    ('provider_line', 'provider, billing, practitioner'),
    ('storm_grants', 'storm damage, storm grant, repair grant'),
    ('climate_advice', 'climate, heat, drought, adaptation'),
    ('service_planning', 'service planning, wait times, regional planning'),
    ('archived_records', 'archived records, old records, closed ministry')
) AS p(key, terms), regexp_split_to_table(p.terms, ',') AS term;

INSERT INTO seed_contact_method (program_key, display_order, label, value) VALUES
    ('life_events', 1, 'Toll free in B.C.', '1-800-555-0120'),
    ('life_events', 2, 'Victoria', '250-555-0121'),
    ('life_events', 3, 'Mail', 'PO Box 0000 Stn Sample, Sampleton BC V0V 0V0'),
    ('fire_report', 1, 'Toll free', '1-800-555-0122'),
    ('fire_report', 2, 'Outside B.C.', '604-555-0123'),
    ('fire_info', 1, 'Phone', '1-800-555-0124'),
    ('fire_info', 2, 'Email', 'fireinfo@woodlands.example'),
    ('fire_bans', 1, 'Phone', '250-555-0125'),
    ('burn_permits', 1, 'Phone', '250-555-0126'),
    ('burn_permits', 2, 'Email', 'burnpermits@woodlands.example'),
    ('flood_hazard', 1, 'Phone', '1-800-555-0127'),
    ('flood_hazard', 2, 'Email', 'floodwatch@woodlands.example'),
    ('nurse_line', 1, 'Toll free', '1-800-555-0128'),
    ('nurse_line', 2, 'Deaf and hard of hearing', '604-555-0129'),
    ('medication', 1, 'Toll free in B.C.', '1-800-555-0130'),
    ('medication', 2, 'Victoria', '250-555-0131'),
    ('medication', 3, 'Email', 'coverage@wellness.example'),
    ('medication', 4, 'Mail', 'PO Box 0000 Stn Sample, Sampleton BC V0V 0V0'),
    ('crisis', 1, 'Phone', '1-800-555-0132'),
    ('crisis', 2, 'Text line', '604-555-0133'),
    ('rec_grants', 1, 'Phone', '250-555-0134'),
    ('rec_grants', 2, 'Email', 'recgrants@wellness.example'),
    ('tenancy', 1, 'Toll free', '1-800-555-0135'),
    ('tenancy', 2, 'Vancouver', '604-555-0136'),
    ('tenancy', 3, 'Email', 'tenancy@homes.example'),
    ('tenancy', 4, 'Mail', 'PO Box 0000 Stn Sample, Sampleton BC V0V 0V0'),
    ('rent_supplement', 1, 'Phone', '250-555-0137'),
    ('rent_supplement', 2, 'Email', 'rentsupport@homes.example'),
    ('power_outage', 1, 'Phone', '1-800-555-0138'),
    ('power_outage', 2, 'Email', 'outages@lantern.example'),
    ('provider_line', 1, 'Phone', '250-555-0139'),
    ('storm_grants', 1, 'Phone', '250-555-0140'),
    ('climate_advice', 1, 'Email', 'climate@woodlands.example'),
    ('service_planning', 1, 'Phone', '604-555-0141'),
    ('archived_records', 1, 'Phone', '250-555-0142');

-- Lifecycle fixtures: rows that are not public, have ended or start in the future.
UPDATE seed_organization SET entry_is_public = false WHERE key = 'planning';
UPDATE seed_organization SET effective_date = '2000-01-01T00:00:00Z', end_date = '2011-01-01T00:00:00Z' WHERE key = 'retired';
UPDATE seed_organization SET effective_date = '2099-01-01T00:00:00Z' WHERE key = 'pathways';

UPDATE seed_unit SET entry_is_public = false WHERE key = 'planning_unit';
UPDATE seed_unit SET effective_date = '2000-01-01T00:00:00Z', end_date = '2011-01-01T00:00:00Z' WHERE key IN ('pilot_office', 'closure_office');
UPDATE seed_unit SET effective_date = '2099-01-01T00:00:00Z' WHERE key = 'rec_grants';

UPDATE seed_topic SET effective_date = '2000-01-01T00:00:00Z', end_date = '2011-01-01T00:00:00Z' WHERE key = 'storm_grants';
UPDATE seed_topic SET effective_date = '2099-01-01T00:00:00Z' WHERE key = 'climate';

UPDATE seed_program SET entry_is_public = false WHERE key = 'provider_line';
UPDATE seed_program SET effective_date = '2000-01-01T00:00:00Z', end_date = '2011-01-01T00:00:00Z' WHERE key IN ('storm_grants', 'archived_records');
UPDATE seed_program SET effective_date = '2099-01-01T00:00:00Z' WHERE key IN ('rec_grants', 'climate_advice');

-- Depth of each unit below a root, derived from parent_key. A unit that is never reached (a parent loop) keeps a
-- null depth, is not written, and fails the closing check.
UPDATE seed_unit u SET depth = t.depth
FROM (
    WITH RECURSIVE tree (key, depth) AS (
        SELECT key, 0 FROM seed_unit WHERE parent_key IS NULL
        UNION ALL
        SELECT c.key, t.depth + 1 FROM seed_unit c JOIN tree t ON c.parent_key = t.key
    )
    SELECT key, depth FROM tree
) t
WHERE t.key = u.key;

-- Write the real tables. Foreign keys resolve by public_id, so the identity sequences need no reset.

INSERT INTO directory.organization
    (public_id, organization_code, name, description, organization_type_code, telephone_area_code, telephone,
     fax_area_code, fax, mail_address1, mail_city, mail_postal_code, url, email,
     entry_is_public, effective_date, end_date, updated_at)
SELECT public_id, organization_code, name, description, organization_type_code, telephone_area_code, telephone,
       fax_area_code, fax, mail_address1, mail_city, mail_postal_code, url, email,
       entry_is_public, effective_date, end_date, CURRENT_TIMESTAMP(3)
FROM seed_organization
ON CONFLICT (public_id) DO UPDATE SET
    organization_code = EXCLUDED.organization_code,
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    organization_type_code = EXCLUDED.organization_type_code,
    telephone_area_code = EXCLUDED.telephone_area_code,
    telephone = EXCLUDED.telephone,
    fax_area_code = EXCLUDED.fax_area_code,
    fax = EXCLUDED.fax,
    mail_address1 = EXCLUDED.mail_address1,
    mail_city = EXCLUDED.mail_city,
    mail_postal_code = EXCLUDED.mail_postal_code,
    url = EXCLUDED.url,
    email = EXCLUDED.email,
    entry_is_public = EXCLUDED.entry_is_public,
    effective_date = EXCLUDED.effective_date,
    end_date = EXCLUDED.end_date,
    updated_at = CURRENT_TIMESTAMP(3);

-- One statement per depth, parents first: a child can't see a parent inserted by the same statement.
-- organization_id is left out of the update on purpose (a unit's organization is fixed).
DO $units$
DECLARE
    unit_depth integer;
BEGIN
    FOR unit_depth IN 0..(SELECT coalesce(max(depth), 0) FROM seed_unit) LOOP
        INSERT INTO directory.organizational_unit
            (public_id, organization_id, parent_id, organizational_unit_code, name, description,
             telephone_area_code, telephone, non_standard_phone, email, url,
             entry_is_public, effective_date, end_date, updated_at)
        SELECT s.public_id, o.id, p.id, s.code, s.name, s.description,
               s.telephone_area_code, s.telephone, s.non_standard_phone, s.email, s.url,
               s.entry_is_public, s.effective_date, s.end_date, CURRENT_TIMESTAMP(3)
        FROM seed_unit s
        JOIN seed_organization so ON so.key = s.organization_key
        JOIN directory.organization o ON o.public_id = so.public_id
        LEFT JOIN seed_unit sp ON sp.key = s.parent_key
        LEFT JOIN directory.organizational_unit p ON p.public_id = sp.public_id
        WHERE s.depth = unit_depth
          AND (s.parent_key IS NULL OR p.id IS NOT NULL)
        ON CONFLICT (public_id) DO UPDATE SET
            parent_id = EXCLUDED.parent_id,
            organizational_unit_code = EXCLUDED.organizational_unit_code,
            name = EXCLUDED.name,
            description = EXCLUDED.description,
            telephone_area_code = EXCLUDED.telephone_area_code,
            telephone = EXCLUDED.telephone,
            non_standard_phone = EXCLUDED.non_standard_phone,
            email = EXCLUDED.email,
            url = EXCLUDED.url,
            entry_is_public = EXCLUDED.entry_is_public,
            effective_date = EXCLUDED.effective_date,
            end_date = EXCLUDED.end_date,
            updated_at = CURRENT_TIMESTAMP(3);
    END LOOP;
END
$units$;

INSERT INTO directory.topic (public_id, name, effective_date, end_date, updated_at)
SELECT public_id, name, effective_date, end_date, CURRENT_TIMESTAMP(3)
FROM seed_topic
ON CONFLICT (public_id) DO UPDATE SET
    name = EXCLUDED.name,
    effective_date = EXCLUDED.effective_date,
    end_date = EXCLUDED.end_date,
    updated_at = CURRENT_TIMESTAMP(3);

INSERT INTO directory.program
    (public_id, organization_id, organizational_unit_id, name, description, is_urgent, is_available_24h,
     entry_is_public, effective_date, end_date, updated_at)
SELECT s.public_id, o.id, u.id, s.name, s.description, s.is_urgent, s.is_available_24h,
       s.entry_is_public, s.effective_date, s.end_date, CURRENT_TIMESTAMP(3)
FROM seed_program s
JOIN seed_organization so ON so.key = s.organization_key
JOIN directory.organization o ON o.public_id = so.public_id
LEFT JOIN seed_unit su ON su.key = s.unit_key
LEFT JOIN directory.organizational_unit u ON u.public_id = su.public_id
WHERE s.unit_key IS NULL OR u.id IS NOT NULL
ON CONFLICT (public_id) DO UPDATE SET
    organization_id = EXCLUDED.organization_id,
    organizational_unit_id = EXCLUDED.organizational_unit_id,
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    is_urgent = EXCLUDED.is_urgent,
    is_available_24h = EXCLUDED.is_available_24h,
    entry_is_public = EXCLUDED.entry_is_public,
    effective_date = EXCLUDED.effective_date,
    end_date = EXCLUDED.end_date,
    updated_at = CURRENT_TIMESTAMP(3);

DELETE FROM directory.program_contact_method
WHERE program_id IN (SELECT p.id FROM directory.program p JOIN seed_program s ON s.public_id = p.public_id);
DELETE FROM directory.program_search_term
WHERE program_id IN (SELECT p.id FROM directory.program p JOIN seed_program s ON s.public_id = p.public_id);
DELETE FROM directory.program_topic
WHERE program_id IN (SELECT p.id FROM directory.program p JOIN seed_program s ON s.public_id = p.public_id);
DELETE FROM directory.topic_search_term
WHERE topic_id IN (SELECT t.id FROM directory.topic t JOIN seed_topic s ON s.public_id = t.public_id);

INSERT INTO directory.topic_search_term (topic_id, term)
SELECT t.id, s.term
FROM seed_topic_term s
JOIN seed_topic st ON st.key = s.topic_key
JOIN directory.topic t ON t.public_id = st.public_id;

INSERT INTO directory.program_topic (program_id, topic_id)
SELECT p.id, t.id
FROM seed_program_topic s
JOIN seed_program sp ON sp.key = s.program_key
JOIN directory.program p ON p.public_id = sp.public_id
JOIN seed_topic st ON st.key = s.topic_key
JOIN directory.topic t ON t.public_id = st.public_id;

INSERT INTO directory.program_search_term (program_id, term)
SELECT p.id, s.term
FROM seed_program_term s
JOIN seed_program sp ON sp.key = s.program_key
JOIN directory.program p ON p.public_id = sp.public_id;

INSERT INTO directory.program_contact_method (program_id, label, value, display_order)
SELECT p.id, s.label, s.value, s.display_order
FROM seed_contact_method s
JOIN seed_program sp ON sp.key = s.program_key
JOIN directory.program p ON p.public_id = sp.public_id;

-- Closing check: compare what is stored with the lists above and refuse values that are not clearly fake.
-- An exception rolls the whole migration back, so a bad edit never leaves partial data.
DO $check$
DECLARE
    problems text[] := ARRAY[]::text[];
BEGIN
    problems := problems || ARRAY(
        SELECT format('unit %s has no path to a root unit', key) FROM seed_unit WHERE depth IS NULL);

    problems := problems || ARRAY(
        SELECT format('program %s has no contact method', p.key) FROM seed_program p
        WHERE NOT EXISTS (SELECT 1 FROM seed_contact_method m WHERE m.program_key = p.key));
    problems := problems || ARRAY(
        SELECT format('program %s has no topic', p.key) FROM seed_program p
        WHERE NOT EXISTS (SELECT 1 FROM seed_program_topic l WHERE l.program_key = p.key));

    -- A name that did not resolve leaves a row missing or different
    problems := problems || ARRAY(
        SELECT format('organization %s is missing or differs from the seed', s.key)
        FROM seed_organization s
        LEFT JOIN directory.organization o ON o.public_id = s.public_id
        WHERE o.id IS NULL OR
            (o.organization_code, o.name, o.description, o.organization_type_code, o.telephone_area_code, o.telephone,
             o.fax_area_code, o.fax, o.mail_address1, o.mail_city, o.mail_postal_code, o.url, o.email,
             o.entry_is_public, o.effective_date, o.end_date)
            IS DISTINCT FROM
            (s.organization_code, s.name, s.description, s.organization_type_code, s.telephone_area_code, s.telephone,
             s.fax_area_code, s.fax, s.mail_address1, s.mail_city, s.mail_postal_code, s.url, s.email,
             s.entry_is_public, s.effective_date, s.end_date));
    problems := problems || ARRAY(
        SELECT format('unit %s is missing or differs from the seed (organization, parent or columns)', s.key)
        FROM seed_unit s
        JOIN seed_organization so ON so.key = s.organization_key
        LEFT JOIN seed_unit sp ON sp.key = s.parent_key
        LEFT JOIN directory.organizational_unit u ON u.public_id = s.public_id
        LEFT JOIN directory.organization o ON o.id = u.organization_id
        LEFT JOIN directory.organizational_unit p ON p.id = u.parent_id
        WHERE u.id IS NULL OR
            (o.public_id, p.public_id, u.organizational_unit_code, u.name, u.description, u.telephone_area_code,
             u.telephone, u.non_standard_phone, u.email, u.url, u.entry_is_public, u.effective_date, u.end_date)
            IS DISTINCT FROM
            (so.public_id, sp.public_id, s.code, s.name, s.description, s.telephone_area_code,
             s.telephone, s.non_standard_phone, s.email, s.url, s.entry_is_public, s.effective_date, s.end_date));
    problems := problems || ARRAY(
        SELECT format('topic %s is missing or differs from the seed', s.key)
        FROM seed_topic s
        LEFT JOIN directory.topic t ON t.public_id = s.public_id
        WHERE t.id IS NULL OR
            (t.name, t.effective_date, t.end_date) IS DISTINCT FROM (s.name, s.effective_date, s.end_date));
    problems := problems || ARRAY(
        SELECT format('program %s is missing or differs from the seed (organization, unit or columns)', s.key)
        FROM seed_program s
        JOIN seed_organization so ON so.key = s.organization_key
        LEFT JOIN seed_unit su ON su.key = s.unit_key
        LEFT JOIN directory.program p ON p.public_id = s.public_id
        LEFT JOIN directory.organization o ON o.id = p.organization_id
        LEFT JOIN directory.organizational_unit u ON u.id = p.organizational_unit_id
        WHERE p.id IS NULL OR
            (o.public_id, u.public_id, p.name, p.description, p.is_urgent, p.is_available_24h,
             p.entry_is_public, p.effective_date, p.end_date)
            IS DISTINCT FROM
            (so.public_id, su.public_id, s.name, s.description, s.is_urgent, s.is_available_24h,
             s.entry_is_public, s.effective_date, s.end_date));

    problems := problems || ARRAY(
        SELECT DISTINCT format('topics of program %s differ from the seed', d.key) FROM (
            (SELECT sp.key, st.key AS topic_key FROM seed_program_topic l
                JOIN seed_program sp ON sp.key = l.program_key JOIN seed_topic st ON st.key = l.topic_key
             EXCEPT
             SELECT sp.key, st.key FROM directory.program_topic l
                JOIN directory.program p ON p.id = l.program_id JOIN seed_program sp ON sp.public_id = p.public_id
                JOIN directory.topic t ON t.id = l.topic_id JOIN seed_topic st ON st.public_id = t.public_id)
            UNION ALL
            (SELECT sp.key, coalesce(st.key, l.topic_id::text) FROM directory.program_topic l
                JOIN directory.program p ON p.id = l.program_id JOIN seed_program sp ON sp.public_id = p.public_id
                LEFT JOIN directory.topic t ON t.id = l.topic_id LEFT JOIN seed_topic st ON st.public_id = t.public_id
             EXCEPT
             SELECT l.program_key, l.topic_key FROM seed_program_topic l)
        ) d);
    problems := problems || ARRAY(
        SELECT DISTINCT format('contact methods of program %s differ from the seed', d.key) FROM (
            (SELECT m.program_key, m.display_order, m.label, m.value FROM seed_contact_method m
             EXCEPT
             SELECT sp.key, c.display_order, c.label, c.value FROM directory.program_contact_method c
                JOIN directory.program p ON p.id = c.program_id JOIN seed_program sp ON sp.public_id = p.public_id)
            UNION ALL
            (SELECT sp.key, c.display_order, c.label, c.value FROM directory.program_contact_method c
                JOIN directory.program p ON p.id = c.program_id JOIN seed_program sp ON sp.public_id = p.public_id
             EXCEPT
             SELECT m.program_key, m.display_order, m.label, m.value FROM seed_contact_method m)
        ) d(key, display_order, label, value));
    problems := problems || ARRAY(
        SELECT DISTINCT format('search terms of program %s differ from the seed', d.key) FROM (
            (SELECT t.program_key, t.term FROM seed_program_term t
             EXCEPT
             SELECT sp.key, t.term FROM directory.program_search_term t
                JOIN directory.program p ON p.id = t.program_id JOIN seed_program sp ON sp.public_id = p.public_id)
            UNION ALL
            (SELECT sp.key, t.term FROM directory.program_search_term t
                JOIN directory.program p ON p.id = t.program_id JOIN seed_program sp ON sp.public_id = p.public_id
             EXCEPT
             SELECT t.program_key, t.term FROM seed_program_term t)
        ) d(key, term));
    problems := problems || ARRAY(
        SELECT DISTINCT format('search terms of topic %s differ from the seed', d.key) FROM (
            (SELECT t.topic_key, t.term FROM seed_topic_term t
             EXCEPT
             SELECT st.key, t.term FROM directory.topic_search_term t
                JOIN directory.topic tp ON tp.id = t.topic_id JOIN seed_topic st ON st.public_id = tp.public_id)
            UNION ALL
            (SELECT st.key, t.term FROM directory.topic_search_term t
                JOIN directory.topic tp ON tp.id = t.topic_id JOIN seed_topic st ON st.public_id = tp.public_id
             EXCEPT
             SELECT t.topic_key, t.term FROM seed_topic_term t)
        ) d(key, term));

    IF EXISTS (
        WITH RECURSIVE walk (start_id, parent_id, depth) AS (
            SELECT u.id, u.parent_id, 1 FROM directory.organizational_unit u
            WHERE u.public_id IN (SELECT public_id FROM seed_unit)
            UNION ALL
            SELECT w.start_id, u.parent_id, w.depth + 1
            FROM walk w JOIN directory.organizational_unit u ON u.id = w.parent_id
            WHERE w.depth < 50
        )
        SELECT 1 FROM walk WHERE parent_id = start_id
    ) THEN
        problems := array_append(problems, 'the organizational unit tree has a cycle');
    END IF;

    -- Everything that belongs to an ended organization or unit is ended no later than it (ADR 0017)
    problems := problems || ARRAY(
        SELECT format('unit %s outlives its organization', u.key)
        FROM seed_unit u JOIN seed_organization o ON o.key = u.organization_key
        WHERE o.end_date IS NOT NULL AND (u.end_date IS NULL OR u.end_date > o.end_date));
    problems := problems || ARRAY(
        SELECT format('program %s outlives its organization', p.key)
        FROM seed_program p JOIN seed_organization o ON o.key = p.organization_key
        WHERE o.end_date IS NOT NULL AND (p.end_date IS NULL OR p.end_date > o.end_date));
    problems := problems || ARRAY(
        SELECT format('unit %s outlives its parent unit', c.key)
        FROM seed_unit c JOIN seed_unit p ON p.key = c.parent_key
        WHERE p.end_date IS NOT NULL AND (c.end_date IS NULL OR c.end_date > p.end_date));
    problems := problems || ARRAY(
        SELECT format('program %s outlives its unit', p.key)
        FROM seed_program p JOIN seed_unit u ON u.key = p.unit_key
        WHERE u.end_date IS NOT NULL AND (p.end_date IS NULL OR p.end_date > u.end_date));

    -- Clearly fake, one rule for every seeded text value. Remove the fixed sample mailbox and the fictional phone
    -- numbers (555-0100 to 555-0199, with the +1, 800, 250 or 604 prefix the seed uses), then no run of three or
    -- more digits may remain (digits joined by up to two non-letter characters count as one run). Also refused: a
    -- postal code other than the sample V0V 0V0, gov.bc.ca, an email token not ending .example, a URL or www host
    -- not on .example, and a bare domain with a common TLD.
    -- The area-code columns are the only exemption: they must be three digits and used only beside a number.
    problems := problems || ARRAY(
        SELECT DISTINCT format('%s is not clearly fake', v.source)
        FROM (
            SELECT format('organization %s %s', s.key, c.col) AS source, c.val AS value
            FROM seed_organization s,
                LATERAL (VALUES ('code', s.organization_code), ('name', s.name), ('description', s.description),
                    ('telephone', s.telephone), ('fax', s.fax), ('mail_address1', s.mail_address1),
                    ('mail_city', s.mail_city), ('mail_postal_code', s.mail_postal_code),
                    ('url', s.url), ('email', s.email)) AS c(col, val)
            UNION ALL
            SELECT format('unit %s %s', s.key, c.col), c.val
            FROM seed_unit s,
                LATERAL (VALUES ('code', s.code), ('name', s.name), ('description', s.description),
                    ('telephone', s.telephone), ('non_standard_phone', s.non_standard_phone),
                    ('url', s.url), ('email', s.email)) AS c(col, val)
            UNION ALL SELECT format('topic %s name', key), name FROM seed_topic
            UNION ALL SELECT format('topic %s term', topic_key), term FROM seed_topic_term
            UNION ALL
            SELECT format('program %s %s', s.key, c.col), c.val
            FROM seed_program s, LATERAL (VALUES ('name', s.name), ('description', s.description)) AS c(col, val)
            UNION ALL SELECT format('program %s term', program_key), term FROM seed_program_term
            UNION ALL SELECT format('program %s contact label', program_key), label FROM seed_contact_method
            UNION ALL SELECT format('program %s contact value', program_key), value FROM seed_contact_method
        ) v
        WHERE v.value ~* 'gov\.bc\.ca'
           OR regexp_replace(
                  regexp_replace(v.value, 'PO Box 0000 Stn Sample', '', 'g'),
                  '(?<![0-9])((\+?1[ .-])?(800|250|604)[ .-])?555-01[0-9]{2}(?![0-9])', '', 'g')
              ~ '[0-9]([^[:alpha:][:digit:]]{0,2}[0-9]){2,}'
           OR replace(v.value, 'V0V 0V0', '') ~* '[a-z][0-9][a-z] ?[0-9][a-z][0-9]'
           OR EXISTS (SELECT 1 FROM regexp_matches(v.value, '[^\s@]+@[^\s@]+', 'g') AS m(token)
                      WHERE m.token[1] !~* '\.example[.,;:)]*$')
           OR EXISTS (SELECT 1 FROM regexp_matches(v.value, '(?:https?://|www\.)\S+', 'gi') AS m(token)
                      WHERE m.token[1] !~* '^(https?://|www\.)[^/?#\s]*\.example(:[0-9]+)?([/?#.,;)]|$)')
           OR v.value ~* '\m[a-z0-9-]+(\.[a-z0-9-]+)*\.(ca|com|org|net|gov|edu|info|io)\M');
    problems := problems || ARRAY(
        SELECT format('organization %s: area code is not three digits or has no number, or mail address is not the fixed sample', s.key)
        FROM seed_organization s
        WHERE s.telephone_area_code !~ '^[0-9]{3}$' OR s.fax_area_code !~ '^[0-9]{3}$'
           OR (s.telephone_area_code IS NOT NULL AND s.telephone IS NULL)
           OR (s.fax_area_code IS NOT NULL AND s.fax IS NULL)
           OR s.mail_address1 <> 'PO Box 0000 Stn Sample'
           OR s.mail_city <> 'Sampleton'
           OR s.mail_postal_code <> 'V0V 0V0');
    problems := problems || ARRAY(
        SELECT format('unit %s: area code is not three digits or has no number', s.key)
        FROM seed_unit s
        WHERE s.telephone_area_code !~ '^[0-9]{3}$' OR (s.telephone_area_code IS NOT NULL AND s.telephone IS NULL));
    problems := problems || ARRAY(
        SELECT format('organization %s: an email, URL or phone column is not clearly fake', s.key)
        FROM seed_organization s
        WHERE s.email !~ '^[^@\s]+@[^@\s]+\.example$'
           OR s.url !~ '^https://[^/?#\s]+\.example(:[0-9]+)?([/?#]\S*)?$'
           OR s.telephone !~ '555-01[0-9]{2}(?![0-9])'
           OR s.fax !~ '555-01[0-9]{2}(?![0-9])');
    problems := problems || ARRAY(
        SELECT format('unit %s: an email, URL or phone column is not clearly fake', s.key)
        FROM seed_unit s
        WHERE s.email !~ '^[^@\s]+@[^@\s]+\.example$'
           OR s.url !~ '^https://[^/?#\s]+\.example(:[0-9]+)?([/?#]\S*)?$'
           OR s.telephone !~ '555-01[0-9]{2}(?![0-9])'
           OR s.non_standard_phone !~ '555-01[0-9]{2}(?![0-9])');
    problems := problems || ARRAY(
        SELECT format('program %s: contact value %s looks like a number without 555-01xx', m.program_key, m.display_order)
        FROM seed_contact_method m
        WHERE m.value ~ '^[0-9+*(][0-9 ().+*-]*$' AND m.value !~ '555-01[0-9]{2}(?![0-9])');

    IF cardinality(problems) > 0 THEN
        RAISE EXCEPTION 'Seed data check failed: %', array_to_string(problems, '; ');
    END IF;
END
$check$;
