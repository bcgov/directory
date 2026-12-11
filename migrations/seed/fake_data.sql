-- Fake data for local Docker development only; nothing deployed loads it.
-- All data is invented: phone numbers 555-0100 to 555-0199, .example emails and URLs, one sample address.
-- Runs once (see the guard); reset the database with `docker compose down -v` to load it again.
\set ON_ERROR_STOP on

SELECT EXISTS (SELECT 1 FROM directory.organization WHERE organization_code LIKE 'SEED-%') AS seeded \gset
\if :seeded
    \echo 'Fake data already present; nothing to do (docker compose down -v to reseed).'
    \quit
\endif

BEGIN;

INSERT INTO directory.organization
    (public_id, organization_code, name, description, organization_type_code, telephone_area_code, telephone,
     fax_area_code, fax, mail_address1, mail_city, mail_postal_code, url, email, entry_is_public, effective_date, end_date)
VALUES
    ('a1000000-0000-4000-8000-000000000001', 'SEED-WELLNESS', 'Ministry of Wellness and Recreation', 'Health services, wellness programs and recreation grants.', 'M', '250', '555-0101', '250', '555-0102', 'PO Box 0000 Stn Sample', 'Sampleton', 'V0V 0V0', 'https://wellness.example', 'info@wellness.example', true, '2020-01-01', NULL),
    ('a1000000-0000-4000-8000-000000000002', 'SEED-WOODLANDS', 'Ministry of Woodlands and Rivers', 'Forests, fire services, rivers and flood response.', 'M', '604', '555-0103', NULL, NULL, NULL, NULL, NULL, 'https://woodlands.example', 'info@woodlands.example', true, '2020-01-01', NULL),
    ('a1000000-0000-4000-8000-000000000003', 'SEED-HOMES', 'Ministry of Homes and Neighbourhoods', 'Housing, tenancy and neighbourhood supports.', 'M', '250', '555-0104', NULL, NULL, NULL, NULL, NULL, 'https://homes.example', 'info@homes.example', true, '2020-01-01', NULL),
    ('a1000000-0000-4000-8000-000000000004', 'SEED-LANTERN', 'Coastal Lantern Corporation', 'Invented Crown corporation that supplies electricity.', 'C', '604', '555-0105', NULL, NULL, NULL, NULL, NULL, 'https://lantern.example', 'info@lantern.example', true, '2020-01-01', NULL),
    ('a1000000-0000-4000-8000-000000000005', 'SEED-PLANNING', 'Office of Provisional Planning', 'Not yet approved for the public directory.', 'O', '250', '555-0106', NULL, NULL, NULL, NULL, NULL, 'https://planning.example', 'info@planning.example', false, '2020-01-01', NULL),
    ('a1000000-0000-4000-8000-000000000006', 'SEED-RETIRED', 'Ministry of Retired Services', 'Closed. Its remaining records are held elsewhere.', 'M', '250', '555-0107', NULL, NULL, NULL, NULL, NULL, 'https://retired.example', 'info@retired.example', true, '2000-01-01', '2011-01-01'),
    ('a1000000-0000-4000-8000-000000000007', 'SEED-PATHWAYS', 'Ministry of Future Pathways', 'Starts in the future, so it is not shown yet.', 'M', '250', '555-0108', NULL, NULL, NULL, NULL, NULL, 'https://pathways.example', 'info@pathways.example', true, '2099-01-01', NULL);

-- Units, depth 0 (roots)
INSERT INTO directory.organizational_unit
    (public_id, organization_id, parent_id, organizational_unit_code, name, description, telephone_area_code, telephone,
     non_standard_phone, email, url, entry_is_public, effective_date, end_date)
SELECT v.public_id::uuid, o.id, p.id, v.code, v.name, v.description, v.area_code, v.telephone, v.non_standard_phone,
       v.email, v.url, v.entry_is_public, v.effective_date::timestamptz, v.end_date::timestamptz
FROM (VALUES
    ('b1000000-0000-4000-8000-000000000001', 'SEED-WOODLANDS', NULL, 'SEED-FFS', 'Forest Fire Service', 'Fire detection, reporting and information.', '250', '555-0110', NULL, 'fire@woodlands.example', NULL, true, '2020-01-01', NULL),
    ('b1000000-0000-4000-8000-000000000004', 'SEED-WOODLANDS', NULL, 'SEED-RFW', 'Rivers and Flood Watch Branch', 'Monitors river levels and flood hazards.', NULL, NULL, NULL, 'floodwatch@woodlands.example', NULL, true, '2020-01-01', NULL),
    ('b1000000-0000-4000-8000-000000000005', 'SEED-WOODLANDS', NULL, 'SEED-SPO', 'Seedling Pilot Office', 'A closed pilot.', NULL, NULL, NULL, NULL, NULL, true, '2000-01-01', '2011-01-01'),
    ('b1000000-0000-4000-8000-000000000006', 'SEED-WELLNESS', NULL, 'SEED-HLB', 'Health Line Branch', 'Telephone health advice and crisis support.', '250', '555-0111', NULL, NULL, 'https://wellness.example/health-line', true, '2020-01-01', NULL),
    ('b1000000-0000-4000-8000-000000000007', 'SEED-WELLNESS', NULL, 'SEED-RGB', 'Recreation Grants Branch', 'Funds community recreation.', NULL, NULL, NULL, NULL, NULL, true, '2099-01-01', NULL),
    ('b1000000-0000-4000-8000-000000000008', 'SEED-WELLNESS', NULL, 'SEED-IPU', 'Internal Planning Unit', 'Internal; not shown in the public directory.', NULL, NULL, NULL, NULL, NULL, false, '2020-01-01', NULL),
    ('b1000000-0000-4000-8000-000000000009', 'SEED-HOMES', NULL, 'SEED-THB', 'Tenancy Help Branch', 'Helps renters and landlords.', '604', '555-0112', NULL, NULL, NULL, true, '2020-01-01', NULL),
    ('b1000000-0000-4000-8000-000000000010', 'SEED-LANTERN', NULL, 'SEED-CCC', 'Customer Care Centre', 'Customer service and outage reporting.', NULL, NULL, '1-800-555-0119', NULL, NULL, true, '2020-01-01', NULL),
    ('b1000000-0000-4000-8000-000000000011', 'SEED-RETIRED', NULL, 'SEED-RCO', 'Records Closure Office', 'Closed with its ministry.', NULL, NULL, NULL, NULL, NULL, true, '2000-01-01', '2011-01-01')
) AS v (public_id, organization_code, parent_public_id, code, name, description, area_code, telephone, non_standard_phone,
         email, url, entry_is_public, effective_date, end_date)
JOIN directory.organization o ON o.organization_code = v.organization_code
LEFT JOIN directory.organizational_unit p ON p.public_id = v.parent_public_id::uuid;

-- Units, depth 1: parents are already inserted
INSERT INTO directory.organizational_unit
    (public_id, organization_id, parent_id, organizational_unit_code, name, description, telephone_area_code, telephone,
     non_standard_phone, email, url, entry_is_public, effective_date, end_date)
SELECT v.public_id::uuid, o.id, p.id, v.code, v.name, v.description, v.area_code, v.telephone, v.non_standard_phone,
       v.email, v.url, v.entry_is_public, v.effective_date::timestamptz, v.end_date::timestamptz
FROM (VALUES
    ('b1000000-0000-4000-8000-000000000002', 'SEED-WOODLANDS', 'b1000000-0000-4000-8000-000000000001', 'SEED-FRC', 'Fire Reporting Centre', 'Takes reports of fires and smoke.', NULL, NULL, NULL, NULL, NULL, true, '2020-01-01', NULL)
) AS v (public_id, organization_code, parent_public_id, code, name, description, area_code, telephone, non_standard_phone,
         email, url, entry_is_public, effective_date, end_date)
JOIN directory.organization o ON o.organization_code = v.organization_code
LEFT JOIN directory.organizational_unit p ON p.public_id = v.parent_public_id::uuid;

-- Units, depth 2: parents are already inserted
INSERT INTO directory.organizational_unit
    (public_id, organization_id, parent_id, organizational_unit_code, name, description, telephone_area_code, telephone,
     non_standard_phone, email, url, entry_is_public, effective_date, end_date)
SELECT v.public_id::uuid, o.id, p.id, v.code, v.name, v.description, v.area_code, v.telephone, v.non_standard_phone,
       v.email, v.url, v.entry_is_public, v.effective_date::timestamptz, v.end_date::timestamptz
FROM (VALUES
    ('b1000000-0000-4000-8000-000000000003', 'SEED-WOODLANDS', 'b1000000-0000-4000-8000-000000000002', 'SEED-BPD', 'Burn Permits Desk', 'Issues open burning permits.', NULL, NULL, NULL, NULL, NULL, true, '2020-01-01', NULL)
) AS v (public_id, organization_code, parent_public_id, code, name, description, area_code, telephone, non_standard_phone,
         email, url, entry_is_public, effective_date, end_date)
JOIN directory.organization o ON o.organization_code = v.organization_code
LEFT JOIN directory.organizational_unit p ON p.public_id = v.parent_public_id::uuid;

INSERT INTO directory.topic (public_id, name, effective_date, end_date) VALUES
    ('c1000000-0000-4000-8000-000000000001', 'Health', '2020-01-01', NULL),
    ('c1000000-0000-4000-8000-000000000002', 'Housing and tenancy', '2020-01-01', NULL),
    ('c1000000-0000-4000-8000-000000000003', 'Public safety and emergency services', '2020-01-01', NULL),
    ('c1000000-0000-4000-8000-000000000004', 'Birth, adoption, death, marriage and divorce', '2020-01-01', NULL),
    ('c1000000-0000-4000-8000-000000000005', 'Environmental protection and sustainability', '2020-01-01', NULL),
    ('c1000000-0000-4000-8000-000000000006', 'Family and social supports', '2020-01-01', NULL),
    ('c1000000-0000-4000-8000-000000000007', 'Recreation and outdoors', '2020-01-01', NULL),
    ('c1000000-0000-4000-8000-000000000008', 'Storm recovery grants', '2000-01-01', '2011-01-01'),
    ('c1000000-0000-4000-8000-000000000009', 'Climate adaptation', '2099-01-01', NULL);

-- Plain-language words people search with, comma separated
INSERT INTO directory.topic_search_term (topic_id, term)
SELECT t.id, trim(term)
FROM (VALUES
    ('c1000000-0000-4000-8000-000000000001', 'clinic, doctor, health, hospital, medical'),
    ('c1000000-0000-4000-8000-000000000002', 'eviction, housing, landlord, rent, tenant'),
    ('c1000000-0000-4000-8000-000000000003', 'disaster, emergency, evacuation, fire, flood'),
    ('c1000000-0000-4000-8000-000000000004', 'adoption, birth, certificate, death, divorce, marriage'),
    ('c1000000-0000-4000-8000-000000000005', 'air quality, burning, environment, pollution, recycling'),
    ('c1000000-0000-4000-8000-000000000006', 'benefits, child care, disability, family, income support'),
    ('c1000000-0000-4000-8000-000000000007', 'camping, hiking, outdoors, parks, recreation'),
    ('c1000000-0000-4000-8000-000000000008', 'grant, storm'),
    ('c1000000-0000-4000-8000-000000000009', 'climate, drought, heat')
) AS v (topic_public_id, terms)
JOIN directory.topic t ON t.public_id = v.topic_public_id::uuid
CROSS JOIN LATERAL unnest(string_to_array(v.terms, ',')) AS term;

INSERT INTO directory.program
    (public_id, organization_id, organizational_unit_id, name, description, is_urgent, is_available_24h, entry_is_public,
     effective_date, end_date)
SELECT v.public_id::uuid, o.id, u.id, v.name, v.description, v.is_urgent, v.is_available_24h, v.entry_is_public,
       v.effective_date::timestamptz, v.end_date::timestamptz
FROM (VALUES
    ('d1000000-0000-4000-8000-000000000001', 'SEED-WELLNESS', NULL, 'Life Events Registry line', 'Certificates and records for births, deaths, marriages and legal name changes.', false, false, true, '2020-01-01', NULL),
    ('d1000000-0000-4000-8000-000000000002', 'SEED-WOODLANDS', 'b1000000-0000-4000-8000-000000000001', 'Report a forest fire', 'Report a forest fire, heavy smoke or unsafe burning, any time of day.', true, true, true, '2020-01-01', NULL),
    ('d1000000-0000-4000-8000-000000000003', 'SEED-WOODLANDS', 'b1000000-0000-4000-8000-000000000001', 'Fire information line', 'Questions about current fires, smoke and evacuation notices.', false, false, true, '2020-01-01', NULL),
    ('d1000000-0000-4000-8000-000000000004', 'SEED-WOODLANDS', 'b1000000-0000-4000-8000-000000000001', 'Fire ban and restrictions line', 'Where campfires and open burning are restricted.', false, false, true, '2020-01-01', NULL),
    ('d1000000-0000-4000-8000-000000000005', 'SEED-WOODLANDS', 'b1000000-0000-4000-8000-000000000003', 'Open burning permit line', 'Permits and registration for open burning and slash burns.', false, false, true, '2020-01-01', NULL),
    ('d1000000-0000-4000-8000-000000000006', 'SEED-WOODLANDS', 'b1000000-0000-4000-8000-000000000004', 'Flood hazard reporting line', 'Report flooding, a washed-out road or a river hazard.', true, false, true, '2020-01-01', NULL),
    ('d1000000-0000-4000-8000-000000000007', 'SEED-WELLNESS', 'b1000000-0000-4000-8000-000000000006', 'Nurse advice line', 'Speak to a nurse about symptoms and when to seek care, any time of day.', false, true, true, '2020-01-01', NULL),
    ('d1000000-0000-4000-8000-000000000008', 'SEED-WELLNESS', NULL, 'Medication coverage line', 'Prescription coverage, deductibles and enrolment questions. Weekdays during business hours.', false, false, true, '2020-01-01', NULL),
    ('d1000000-0000-4000-8000-000000000009', 'SEED-WELLNESS', 'b1000000-0000-4000-8000-000000000006', 'Wellness crisis line', 'Talk to a trained responder when you or someone you know is in distress.', true, true, true, '2020-01-01', NULL),
    ('d1000000-0000-4000-8000-000000000010', 'SEED-WELLNESS', 'b1000000-0000-4000-8000-000000000007', 'Community recreation grants', 'Funding for local recreation facilities and programs.', false, false, true, '2099-01-01', NULL),
    ('d1000000-0000-4000-8000-000000000011', 'SEED-HOMES', 'b1000000-0000-4000-8000-000000000009', 'Tenancy help line', 'Rules for renters and landlords, deposits, rent increases and evictions.', false, false, true, '2020-01-01', NULL),
    ('d1000000-0000-4000-8000-000000000012', 'SEED-HOMES', NULL, 'Rent supplement office', 'Monthly help with rent for low-income households.', false, false, true, '2020-01-01', NULL),
    ('d1000000-0000-4000-8000-000000000013', 'SEED-LANTERN', 'b1000000-0000-4000-8000-000000000010', 'Power outage and downed line reporting', 'Report an outage or a downed power line, any time of day.', false, true, true, '2020-01-01', NULL),
    ('d1000000-0000-4000-8000-000000000014', 'SEED-WELLNESS', NULL, 'Provider enquiries line', 'For health care providers. Not yet approved for the public directory.', false, false, false, '2020-01-01', NULL),
    ('d1000000-0000-4000-8000-000000000015', 'SEED-WOODLANDS', NULL, 'Storm recovery grant line', 'Grants for storm damage repair. The program has closed.', false, false, true, '2000-01-01', '2011-01-01'),
    ('d1000000-0000-4000-8000-000000000016', 'SEED-WOODLANDS', NULL, 'Climate adaptation advice line', 'Advice on heat, drought and wildfire readiness for local governments.', false, false, true, '2099-01-01', NULL),
    ('d1000000-0000-4000-8000-000000000017', 'SEED-WELLNESS', 'b1000000-0000-4000-8000-000000000008', 'Service planning enquiries', 'Questions about regional service planning and wait times.', false, false, true, '2020-01-01', NULL),
    ('d1000000-0000-4000-8000-000000000018', 'SEED-RETIRED', 'b1000000-0000-4000-8000-000000000011', 'Archived records enquiries', 'Closed. Records of the retired ministry are held elsewhere.', false, false, true, '2000-01-01', '2011-01-01')
) AS v (public_id, organization_code, unit_public_id, name, description, is_urgent, is_available_24h, entry_is_public,
         effective_date, end_date)
JOIN directory.organization o ON o.organization_code = v.organization_code
LEFT JOIN directory.organizational_unit u ON u.public_id = v.unit_public_id::uuid;

INSERT INTO directory.program_topic (program_id, topic_id)
SELECT p.id, t.id
FROM (VALUES
    ('d1000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000004'),
    ('d1000000-0000-4000-8000-000000000002', 'c1000000-0000-4000-8000-000000000003'),
    ('d1000000-0000-4000-8000-000000000003', 'c1000000-0000-4000-8000-000000000003'),
    ('d1000000-0000-4000-8000-000000000004', 'c1000000-0000-4000-8000-000000000003'),
    ('d1000000-0000-4000-8000-000000000004', 'c1000000-0000-4000-8000-000000000007'),
    ('d1000000-0000-4000-8000-000000000005', 'c1000000-0000-4000-8000-000000000005'),
    ('d1000000-0000-4000-8000-000000000006', 'c1000000-0000-4000-8000-000000000003'),
    ('d1000000-0000-4000-8000-000000000007', 'c1000000-0000-4000-8000-000000000001'),
    ('d1000000-0000-4000-8000-000000000008', 'c1000000-0000-4000-8000-000000000001'),
    ('d1000000-0000-4000-8000-000000000009', 'c1000000-0000-4000-8000-000000000001'),
    ('d1000000-0000-4000-8000-000000000009', 'c1000000-0000-4000-8000-000000000006'),
    ('d1000000-0000-4000-8000-000000000010', 'c1000000-0000-4000-8000-000000000007'),
    ('d1000000-0000-4000-8000-000000000011', 'c1000000-0000-4000-8000-000000000002'),
    ('d1000000-0000-4000-8000-000000000012', 'c1000000-0000-4000-8000-000000000002'),
    ('d1000000-0000-4000-8000-000000000012', 'c1000000-0000-4000-8000-000000000006'),
    ('d1000000-0000-4000-8000-000000000013', 'c1000000-0000-4000-8000-000000000003'),
    ('d1000000-0000-4000-8000-000000000014', 'c1000000-0000-4000-8000-000000000001'),
    ('d1000000-0000-4000-8000-000000000015', 'c1000000-0000-4000-8000-000000000008'),
    ('d1000000-0000-4000-8000-000000000016', 'c1000000-0000-4000-8000-000000000009'),
    ('d1000000-0000-4000-8000-000000000017', 'c1000000-0000-4000-8000-000000000006'),
    ('d1000000-0000-4000-8000-000000000018', 'c1000000-0000-4000-8000-000000000004')
) AS v (program_public_id, topic_public_id)
JOIN directory.program p ON p.public_id = v.program_public_id::uuid
JOIN directory.topic t ON t.public_id = v.topic_public_id::uuid;

INSERT INTO directory.program_search_term (program_id, term)
SELECT p.id, trim(term)
FROM (VALUES
    ('d1000000-0000-4000-8000-000000000001', 'birth certificate, change my name, death certificate, marriage certificate, marriage licence, name change, vital records'),
    ('d1000000-0000-4000-8000-000000000002', 'forest fire, report a fire, smoke, unsafe burning, wildfire'),
    ('d1000000-0000-4000-8000-000000000003', 'evacuation order, fire danger, fire update, smoke forecast, wildfire status'),
    ('d1000000-0000-4000-8000-000000000004', 'campfire, campfire ban, fire ban, fire restrictions'),
    ('d1000000-0000-4000-8000-000000000005', 'brush burning, burn permit, burn registration, open burning, slash burn'),
    ('d1000000-0000-4000-8000-000000000006', 'flood, high water, river level, sandbags, washout'),
    ('d1000000-0000-4000-8000-000000000007', 'fever, health advice, nurse, rash, sick, symptoms'),
    ('d1000000-0000-4000-8000-000000000008', 'deductible, drug coverage, medication, pharmacy, prescription'),
    ('d1000000-0000-4000-8000-000000000009', 'counselling, crisis, distress, mental health, talk to someone'),
    ('d1000000-0000-4000-8000-000000000010', 'community grant, recreation grant, sports funding'),
    ('d1000000-0000-4000-8000-000000000011', 'eviction, landlord, rent, rent increase, renting, security deposit, tenant'),
    ('d1000000-0000-4000-8000-000000000012', 'affordable housing, housing benefit, rent supplement, subsidized housing'),
    ('d1000000-0000-4000-8000-000000000013', 'blackout, downed power line, electricity, hydro, power outage'),
    ('d1000000-0000-4000-8000-000000000014', 'billing, practitioner, provider'),
    ('d1000000-0000-4000-8000-000000000015', 'repair grant, storm damage, storm grant'),
    ('d1000000-0000-4000-8000-000000000016', 'adaptation, climate, drought, heat'),
    ('d1000000-0000-4000-8000-000000000017', 'regional planning, service planning, wait times'),
    ('d1000000-0000-4000-8000-000000000018', 'archived records, closed ministry, old records')
) AS v (program_public_id, terms)
JOIN directory.program p ON p.public_id = v.program_public_id::uuid
CROSS JOIN LATERAL unnest(string_to_array(v.terms, ',')) AS term;

INSERT INTO directory.program_contact_method (program_id, display_order, label, value)
SELECT p.id, v.display_order, v.label, v.value
FROM (VALUES
    ('d1000000-0000-4000-8000-000000000001', 1, 'Toll free in B.C.', '1-800-555-0120'),
    ('d1000000-0000-4000-8000-000000000001', 2, 'Victoria', '250-555-0121'),
    ('d1000000-0000-4000-8000-000000000001', 3, 'Mail', 'PO Box 0000 Stn Sample, Sampleton BC V0V 0V0'),
    ('d1000000-0000-4000-8000-000000000002', 1, 'Toll free', '1-800-555-0122'),
    ('d1000000-0000-4000-8000-000000000002', 2, 'Outside B.C.', '604-555-0123'),
    ('d1000000-0000-4000-8000-000000000003', 1, 'Phone', '1-800-555-0124'),
    ('d1000000-0000-4000-8000-000000000003', 2, 'Email', 'fireinfo@woodlands.example'),
    ('d1000000-0000-4000-8000-000000000004', 1, 'Phone', '250-555-0125'),
    ('d1000000-0000-4000-8000-000000000005', 1, 'Phone', '250-555-0126'),
    ('d1000000-0000-4000-8000-000000000005', 2, 'Email', 'burnpermits@woodlands.example'),
    ('d1000000-0000-4000-8000-000000000006', 1, 'Phone', '1-800-555-0127'),
    ('d1000000-0000-4000-8000-000000000006', 2, 'Email', 'floodwatch@woodlands.example'),
    ('d1000000-0000-4000-8000-000000000007', 1, 'Toll free', '1-800-555-0128'),
    ('d1000000-0000-4000-8000-000000000007', 2, 'Deaf and hard of hearing', '604-555-0129'),
    ('d1000000-0000-4000-8000-000000000008', 1, 'Toll free in B.C.', '1-800-555-0130'),
    ('d1000000-0000-4000-8000-000000000008', 2, 'Victoria', '250-555-0131'),
    ('d1000000-0000-4000-8000-000000000008', 3, 'Email', 'coverage@wellness.example'),
    ('d1000000-0000-4000-8000-000000000008', 4, 'Mail', 'PO Box 0000 Stn Sample, Sampleton BC V0V 0V0'),
    ('d1000000-0000-4000-8000-000000000009', 1, 'Phone', '1-800-555-0132'),
    ('d1000000-0000-4000-8000-000000000009', 2, 'Text line', '604-555-0133'),
    ('d1000000-0000-4000-8000-000000000010', 1, 'Phone', '250-555-0134'),
    ('d1000000-0000-4000-8000-000000000010', 2, 'Email', 'recgrants@wellness.example'),
    ('d1000000-0000-4000-8000-000000000011', 1, 'Toll free', '1-800-555-0135'),
    ('d1000000-0000-4000-8000-000000000011', 2, 'Vancouver', '604-555-0136'),
    ('d1000000-0000-4000-8000-000000000011', 3, 'Email', 'tenancy@homes.example'),
    ('d1000000-0000-4000-8000-000000000011', 4, 'Mail', 'PO Box 0000 Stn Sample, Sampleton BC V0V 0V0'),
    ('d1000000-0000-4000-8000-000000000012', 1, 'Phone', '250-555-0137'),
    ('d1000000-0000-4000-8000-000000000012', 2, 'Email', 'rentsupport@homes.example'),
    ('d1000000-0000-4000-8000-000000000013', 1, 'Phone', '1-800-555-0138'),
    ('d1000000-0000-4000-8000-000000000013', 2, 'Email', 'outages@lantern.example'),
    ('d1000000-0000-4000-8000-000000000014', 1, 'Phone', '250-555-0139'),
    ('d1000000-0000-4000-8000-000000000015', 1, 'Phone', '250-555-0140'),
    ('d1000000-0000-4000-8000-000000000016', 1, 'Email', 'climate@woodlands.example'),
    ('d1000000-0000-4000-8000-000000000017', 1, 'Phone', '604-555-0141'),
    ('d1000000-0000-4000-8000-000000000018', 1, 'Phone', '250-555-0142')
) AS v (program_public_id, display_order, label, value)
JOIN directory.program p ON p.public_id = v.program_public_id::uuid;

COMMIT;
