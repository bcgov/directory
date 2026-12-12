-- Seed data for local Docker only; nothing deployed loads it. Generated: regenerate, don't edit by hand.
-- Real rows come from public gov.bc.ca, studentaidbc.ca and healthlinkbc.ca pages (fetched 2026-12-12). Ministry names, descriptions and contact values are scraped;
-- program names, summaries and the urgent and 24-hour flags come from a curated list. No people.
-- Rows named "ZZ Test ..." are synthetic (555-01xx phones, .example emails) and exercise the visibility and date filters.
-- Runs once: the guard checks one marker row (Ministry of Agriculture). If a load stops part way, reset with `docker compose down -v`.
\set ON_ERROR_STOP on

SELECT EXISTS (SELECT 1 FROM directory.organization WHERE public_id = '99a94615-d2a8-55a6-8f88-b4d90d45049e') AS seeded,
       EXISTS (SELECT 1 FROM directory.organization) AS has_rows \gset
\if :seeded
    \echo 'Seed data already present; nothing to do (docker compose down -v to reseed).'
    \quit
\endif
\if :has_rows
    \echo 'Other organization rows found (for example the earlier fake seed); not seeding. Run docker compose down -v to start clean.'
    \quit
\endif

BEGIN;

INSERT INTO directory.organization
    (public_id, organization_code, name, description, organization_type_code, telephone_area_code, telephone,
     url, email, entry_is_public, effective_date, end_date)
VALUES
    ('99a94615-d2a8-55a6-8f88-b4d90d45049e', 'AGRI', 'Ministry of Agriculture', 'The Ministry of Agriculture is responsible for the production, marketing, processing and merchandising of agriculture and seafood products, as well as supporting our province''s food security, and developing a resilient food system and economy.', 'M', '888', '221-7141', 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/agriculture', NULL, true, '2020-01-01', NULL),
    ('53127a2d-6f58-5f85-8495-60c905ee609e', 'AG', 'Ministry of Attorney General', 'The Attorney General is responsible for legal services including sheriff and court administration services, legal aid, prosecution services, administrative tribunals, civil and family justice services, protection and promotion of human rights, and providing legal advice to Government.', 'M', NULL, NULL, 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/attorney-general', NULL, true, '2020-01-01', NULL),
    ('b39c0862-de0e-5f6f-a572-79cc69fe0ab8', 'CFD', 'Ministry of Children and Family Development', 'The Ministry of Children and Family Development''s (MCFD) primary focus is to support all children and youth in British Columbia to live in safe, healthy and nurturing families and be strongly connected to their communities and culture. The ministry supports the well-being of children, youth and families in British Columbia by providing services that are accessible, inclusive, and culturally respectful.', 'M', '877', '387-7027', 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/children-and-family-development', 'MCF.Info@gov.bc.ca', true, '2020-01-01', NULL),
    ('a90d38b6-49f4-5d51-b555-8ca96c61576f', 'CST', 'Ministry of Citizens'' Services and Technology', 'The Ministry of Citizens'' Services and Technology provides a wide range of services to British Columbians across the province, both in person and online. From BC Services Cards to freedom of information to information technology infrastructure, we help deliver services that people count on.', 'M', NULL, NULL, 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/citizens-services', NULL, true, '2020-01-01', NULL),
    ('185d5474-67f6-5080-9ca6-b3634c46dcd3', 'EDT', 'Ministry of Economic Development and Tourism', NULL, 'M', NULL, NULL, 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/economic-development-and-tourism', NULL, true, '2020-01-01', NULL),
    ('9e979f9b-9d48-5ba8-a22b-7e75291fa4e1', 'ECC', 'Ministry of Education and Child Care', 'The purpose of the British Columbia school system is to enable the more than 620,000 public school students, 95,000 independent school students, and more than 4,400 home-schooled children enrolled each school year, to develop their individual potential and to acquire the knowledge, skills and abilities needed to contribute to a healthy society and a prosperous and sustainable economy.', 'M', NULL, NULL, 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/education', NULL, true, '2020-01-01', NULL),
    ('3aafdc51-fb9d-5e26-887c-0806a699f820', 'EMPR', 'Ministry of Energy, Mines and Petroleum Resources', NULL, 'M', NULL, NULL, 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/energy', NULL, true, '2020-01-01', NULL),
    ('67069013-e5e1-55ba-b733-f3a5bdb90c4d', 'ENV', 'Ministry of Environment', NULL, 'M', NULL, NULL, 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/environment', NULL, true, '2020-01-01', NULL),
    ('c3576e6e-23a3-54d4-bcdc-43a220f23adc', 'FIN', 'Ministry of Finance', 'The Ministry of Finance plays a key role in establishing, implementing and reviewing government''s economic, fiscal, financial management and taxation policies. It is also responsible for provincial tax administration and debt collection.', 'M', NULL, NULL, 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/finance', NULL, true, '2020-01-01', NULL),
    ('c78e77f3-b0aa-5aec-ac26-6477a390f55a', 'FOR', 'Ministry of Forests', 'The Ministry of Forests is responsible for supporting a sustainable and competitive future for B.C.''s forest sector, while taking action to keep forests healthy and protect communities in the face of climate change and extreme weather events.', 'M', NULL, NULL, 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/forests', NULL, true, '2020-01-01', NULL),
    ('08a77a42-9610-5161-b1a1-bea66d58c477', 'HLTH', 'Ministry of Health', 'The Ministry of Health has overall responsibility for ensuring that quality, appropriate, cost effective and timely health services are available for all people in B.C.', 'M', NULL, NULL, 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/health', NULL, true, '2020-01-01', NULL),
    ('aeb86323-168d-5822-bf45-1f39465b93be', 'IRR', 'Ministry of Indigenous Relations and Reconciliation', 'The Ministry of Indigenous Relations and Reconciliation leads the B.C. Government in pursuing reconciliation with the First Nations and Indigenous peoples of British Columbia.', 'M', NULL, NULL, 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/indigenous-relations-reconciliation', NULL, true, '2020-01-01', NULL),
    ('3c899ef9-80d2-54a3-857f-d64a1d3a723e', 'LGHSC', 'Ministry of Local Government, Housing, Sport and Culture', NULL, 'M', NULL, NULL, 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/local-government-housing-sport-and-culture', NULL, true, '2020-01-01', NULL),
    ('1549c051-b180-5f08-859b-0140e16cc7a5', 'PSEL', 'Ministry of Post-Secondary Education and Labour', NULL, 'M', '250', '356-5170', 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/post-secondary-education', 'PSFS.GeneralInquiries@gov.bc.ca', true, '2020-01-01', NULL),
    ('6da63a93-1c2c-5101-8430-33b4e9856104', 'PSSG', 'Ministry of Public Safety and Solicitor General', 'The Ministry of Public Safety and Solicitor General mission is to develop public safety policy and legislation and deliver associated services and programs, and administer regulations for the liquor, cannabis, and gambling sectors.', 'M', NULL, NULL, 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/public-safety-solicitor-general', NULL, true, '2020-01-01', NULL),
    ('ee9766e9-a2d5-5762-94ff-80794c34347a', 'SD', 'Ministry of Social Development', 'The Ministry of Social Development focuses on providing British Columbians in need with a system of supports to help them achieve their social and economic potential.', 'M', '866', '866-0800', 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/social-development', NULL, true, '2020-01-01', NULL),
    ('d1082c77-a283-55ab-a9ca-ca2a3734f164', 'TI', 'Ministry of Transportation and Infrastructure', NULL, 'M', '250', '387-3198', 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/transportation', 'TTWebmaster@gov.bc.ca', true, '2020-01-01', NULL),
    ('bdef97d7-654e-59af-9c77-7c853e107d51', 'WLNRO', 'Ministry of Water, Land and Natural Resource Operations', 'The Ministry of Water, Land and Natural Resource Operations is accountable for integrated land and natural resource management, including objective setting for land and marine environments, effectively managing cumulative effects, and advancing reconciliation with Indigenous peoples, environmental sustainability, and economic growth.', 'M', NULL, NULL, 'https://www2.gov.bc.ca/gov/content/governments/organizational-structure/ministries-organizations/ministries/water-land-and-resources', NULL, true, '2020-01-01', NULL),
    ('0d19b208-c985-5347-b6c2-9fdd41608fd9', 'ZZ-TEST-A', 'ZZ Test Crown Corporation', 'Synthetic seed row for testing; not a real organization.', 'C', '250', '555-0100', 'https://zz-test.example', 'info@zz-test.example', true, '2020-01-01', NULL),
    ('80a8f3a7-81ab-5459-ae2f-2b8ae73766a8', 'ZZ-TEST-B', 'ZZ Test Organization (not public)', 'Synthetic seed row for testing; not a real organization.', 'O', NULL, NULL, NULL, NULL, false, '2020-01-01', NULL),
    ('2e2fb7f0-af75-5411-8175-520f7c7a86f6', 'ZZ-TEST-C', 'ZZ Test Ministry (ended)', 'Synthetic seed row for testing; not a real organization.', 'M', NULL, NULL, NULL, NULL, true, '2000-01-01', '2011-01-01'),
    ('d5f5f626-207a-55e7-ac55-a44a8e2b2825', 'ZZ-TEST-D', 'ZZ Test Ministry (future)', 'Synthetic seed row for testing; not a real organization.', 'M', NULL, NULL, NULL, NULL, true, '2099-01-01', NULL);

-- Units, depth 0
INSERT INTO directory.organizational_unit
    (public_id, organization_id, parent_id, organizational_unit_code, name, description, url, entry_is_public,
     effective_date, end_date)
SELECT v.public_id::uuid, o.id, p.id, v.code, v.name, v.description, v.url, v.entry_is_public,
       v.effective_date::timestamptz, v.end_date::timestamptz
FROM (VALUES
    ('9aa1b026-8cfb-5bd6-a57f-946847e88d69', 'FOR', NULL, 'BCWS', 'BC Wildfire Service', NULL, 'https://www2.gov.bc.ca/gov/content/safety/wildfire-status', true, '2020-01-01', NULL),
    ('70ff6a7f-3905-5b81-a211-48414f56df3e', 'ZZ-TEST-A', NULL, 'ZZ-TEST-U1', 'ZZ Test Division', 'Synthetic seed row for testing; not a real unit.', NULL, true, '2020-01-01', NULL),
    ('26228cef-6099-5587-9945-74bcdf950135', 'ZZ-TEST-A', NULL, 'ZZ-TEST-U4', 'ZZ Test Unit (not public)', 'Synthetic seed row for testing; not a real unit.', NULL, false, '2020-01-01', NULL),
    ('ee86f3e8-bbbb-5df9-9a45-80c69f91777b', 'ZZ-TEST-A', NULL, 'ZZ-TEST-U5', 'ZZ Test Unit (ended)', 'Synthetic seed row for testing; not a real unit.', NULL, true, '2000-01-01', '2011-01-01'),
    ('ffd6ef87-de11-50ee-b208-5bc999451f89', 'ZZ-TEST-A', NULL, 'ZZ-TEST-U6', 'ZZ Test Unit (future)', 'Synthetic seed row for testing; not a real unit.', NULL, true, '2099-01-01', NULL),
    ('fbaa7ab9-f66f-5d54-b06d-ecc22c2c9014', 'ZZ-TEST-C', NULL, 'ZZ-TEST-U7', 'ZZ Test Unit (ended with its ministry)', 'Synthetic seed row for testing; not a real unit.', NULL, true, '2000-01-01', '2011-01-01')
) AS v (public_id, organization_code, parent_public_id, code, name, description, url, entry_is_public,
         effective_date, end_date)
JOIN directory.organization o ON o.organization_code = v.organization_code
LEFT JOIN directory.organizational_unit p ON p.public_id = v.parent_public_id::uuid;

-- Units, depth 1: parents are already inserted
INSERT INTO directory.organizational_unit
    (public_id, organization_id, parent_id, organizational_unit_code, name, description, url, entry_is_public,
     effective_date, end_date)
SELECT v.public_id::uuid, o.id, p.id, v.code, v.name, v.description, v.url, v.entry_is_public,
       v.effective_date::timestamptz, v.end_date::timestamptz
FROM (VALUES
    ('cf4e8e62-1383-56e6-b156-d13dc6e8d07f', 'ZZ-TEST-A', '70ff6a7f-3905-5b81-a211-48414f56df3e', 'ZZ-TEST-U2', 'ZZ Test Branch', 'Synthetic seed row for testing; not a real unit.', NULL, true, '2020-01-01', NULL)
) AS v (public_id, organization_code, parent_public_id, code, name, description, url, entry_is_public,
         effective_date, end_date)
JOIN directory.organization o ON o.organization_code = v.organization_code
LEFT JOIN directory.organizational_unit p ON p.public_id = v.parent_public_id::uuid;

-- Units, depth 2: parents are already inserted
INSERT INTO directory.organizational_unit
    (public_id, organization_id, parent_id, organizational_unit_code, name, description, url, entry_is_public,
     effective_date, end_date)
SELECT v.public_id::uuid, o.id, p.id, v.code, v.name, v.description, v.url, v.entry_is_public,
       v.effective_date::timestamptz, v.end_date::timestamptz
FROM (VALUES
    ('29eb1563-f556-5cbc-9963-4a6c24f7e8b1', 'ZZ-TEST-A', 'cf4e8e62-1383-56e6-b156-d13dc6e8d07f', 'ZZ-TEST-U3', 'ZZ Test Section', 'Synthetic seed row for testing; not a real unit.', NULL, true, '2020-01-01', NULL)
) AS v (public_id, organization_code, parent_public_id, code, name, description, url, entry_is_public,
         effective_date, end_date)
JOIN directory.organization o ON o.organization_code = v.organization_code
LEFT JOIN directory.organizational_unit p ON p.public_id = v.parent_public_id::uuid;

INSERT INTO directory.topic (public_id, name, effective_date, end_date) VALUES
    ('9041b22e-ff18-5767-9e13-f6bca3184ec0', 'Birth, adoption, death, marriage and divorce', '2020-01-01', NULL),
    ('927c6f5f-cfdf-5783-a973-6726fc79d503', 'Education and training', '2020-01-01', NULL),
    ('14a6202a-2033-51dd-8389-d3710a9793dc', 'Employment, business and economic development', '2020-01-01', NULL),
    ('c60e1e35-1445-56fd-bc2b-912d8bb4f897', 'Environmental protection and sustainability', '2020-01-01', NULL),
    ('b005b221-c68f-5575-9c05-42c9dcb3a017', 'Family and social supports', '2020-01-01', NULL),
    ('a015681f-3550-527e-873e-7c2e10a398c5', 'Health', '2020-01-01', NULL),
    ('97786607-f265-52ce-a8cf-9614184a9a88', 'Housing and tenancy', '2020-01-01', NULL),
    ('ca5bcfb1-bd39-59ca-ad56-57ed7494056c', 'Law, crime and justice', '2020-01-01', NULL),
    ('3862dd3c-fe34-5167-ac73-3a90bc39d70b', 'Public safety and emergency services', '2020-01-01', NULL),
    ('ea2db024-cc8d-5780-acc4-7ca182b9c938', 'Taxes and tax credits', '2020-01-01', NULL),
    ('10e51dcd-d26e-5486-949d-46dc512a20f5', 'ZZ Test topic', '2020-01-01', NULL),
    ('8c72e515-2714-50c0-89e0-b9b494db3d2c', 'ZZ Test topic (ended)', '2000-01-01', '2011-01-01'),
    ('47c6e99b-193c-55d5-8643-8c7426aef950', 'ZZ Test topic (future)', '2099-01-01', NULL);

-- Plain-language words people search with, lower-case
INSERT INTO directory.topic_search_term (topic_id, term)
SELECT t.id, v.term
FROM (VALUES
    ('9041b22e-ff18-5767-9e13-f6bca3184ec0', 'adoption'),
    ('9041b22e-ff18-5767-9e13-f6bca3184ec0', 'baby'),
    ('9041b22e-ff18-5767-9e13-f6bca3184ec0', 'birth'),
    ('9041b22e-ff18-5767-9e13-f6bca3184ec0', 'death'),
    ('9041b22e-ff18-5767-9e13-f6bca3184ec0', 'divorce'),
    ('9041b22e-ff18-5767-9e13-f6bca3184ec0', 'funeral'),
    ('9041b22e-ff18-5767-9e13-f6bca3184ec0', 'marriage'),
    ('9041b22e-ff18-5767-9e13-f6bca3184ec0', 'name change'),
    ('9041b22e-ff18-5767-9e13-f6bca3184ec0', 'wedding'),
    ('927c6f5f-cfdf-5783-a973-6726fc79d503', 'college'),
    ('927c6f5f-cfdf-5783-a973-6726fc79d503', 'education'),
    ('927c6f5f-cfdf-5783-a973-6726fc79d503', 'graduation'),
    ('927c6f5f-cfdf-5783-a973-6726fc79d503', 'school'),
    ('927c6f5f-cfdf-5783-a973-6726fc79d503', 'student'),
    ('927c6f5f-cfdf-5783-a973-6726fc79d503', 'training'),
    ('927c6f5f-cfdf-5783-a973-6726fc79d503', 'tuition'),
    ('927c6f5f-cfdf-5783-a973-6726fc79d503', 'university'),
    ('14a6202a-2033-51dd-8389-d3710a9793dc', 'business'),
    ('14a6202a-2033-51dd-8389-d3710a9793dc', 'employer'),
    ('14a6202a-2033-51dd-8389-d3710a9793dc', 'employment'),
    ('14a6202a-2033-51dd-8389-d3710a9793dc', 'job'),
    ('14a6202a-2033-51dd-8389-d3710a9793dc', 'labour'),
    ('14a6202a-2033-51dd-8389-d3710a9793dc', 'wages'),
    ('14a6202a-2033-51dd-8389-d3710a9793dc', 'work'),
    ('14a6202a-2033-51dd-8389-d3710a9793dc', 'workplace'),
    ('c60e1e35-1445-56fd-bc2b-912d8bb4f897', 'conservation'),
    ('c60e1e35-1445-56fd-bc2b-912d8bb4f897', 'environment'),
    ('c60e1e35-1445-56fd-bc2b-912d8bb4f897', 'fishing'),
    ('c60e1e35-1445-56fd-bc2b-912d8bb4f897', 'hunting'),
    ('c60e1e35-1445-56fd-bc2b-912d8bb4f897', 'pollution'),
    ('c60e1e35-1445-56fd-bc2b-912d8bb4f897', 'recycling'),
    ('c60e1e35-1445-56fd-bc2b-912d8bb4f897', 'wildlife'),
    ('b005b221-c68f-5575-9c05-42c9dcb3a017', 'benefits'),
    ('b005b221-c68f-5575-9c05-42c9dcb3a017', 'child care'),
    ('b005b221-c68f-5575-9c05-42c9dcb3a017', 'child protection'),
    ('b005b221-c68f-5575-9c05-42c9dcb3a017', 'disability'),
    ('b005b221-c68f-5575-9c05-42c9dcb3a017', 'family'),
    ('b005b221-c68f-5575-9c05-42c9dcb3a017', 'income assistance'),
    ('b005b221-c68f-5575-9c05-42c9dcb3a017', 'seniors'),
    ('b005b221-c68f-5575-9c05-42c9dcb3a017', 'welfare'),
    ('a015681f-3550-527e-873e-7c2e10a398c5', 'doctor'),
    ('a015681f-3550-527e-873e-7c2e10a398c5', 'health'),
    ('a015681f-3550-527e-873e-7c2e10a398c5', 'hospital'),
    ('a015681f-3550-527e-873e-7c2e10a398c5', 'medical'),
    ('a015681f-3550-527e-873e-7c2e10a398c5', 'medication'),
    ('a015681f-3550-527e-873e-7c2e10a398c5', 'mental health'),
    ('a015681f-3550-527e-873e-7c2e10a398c5', 'nurse'),
    ('97786607-f265-52ce-a8cf-9614184a9a88', 'apartment'),
    ('97786607-f265-52ce-a8cf-9614184a9a88', 'eviction'),
    ('97786607-f265-52ce-a8cf-9614184a9a88', 'housing'),
    ('97786607-f265-52ce-a8cf-9614184a9a88', 'landlord'),
    ('97786607-f265-52ce-a8cf-9614184a9a88', 'rent'),
    ('97786607-f265-52ce-a8cf-9614184a9a88', 'renting'),
    ('97786607-f265-52ce-a8cf-9614184a9a88', 'tenant'),
    ('ca5bcfb1-bd39-59ca-ad56-57ed7494056c', 'court'),
    ('ca5bcfb1-bd39-59ca-ad56-57ed7494056c', 'crime'),
    ('ca5bcfb1-bd39-59ca-ad56-57ed7494056c', 'justice'),
    ('ca5bcfb1-bd39-59ca-ad56-57ed7494056c', 'lawyer'),
    ('ca5bcfb1-bd39-59ca-ad56-57ed7494056c', 'legal'),
    ('ca5bcfb1-bd39-59ca-ad56-57ed7494056c', 'police'),
    ('ca5bcfb1-bd39-59ca-ad56-57ed7494056c', 'victim'),
    ('3862dd3c-fe34-5167-ac73-3a90bc39d70b', 'disaster'),
    ('3862dd3c-fe34-5167-ac73-3a90bc39d70b', 'earthquake'),
    ('3862dd3c-fe34-5167-ac73-3a90bc39d70b', 'emergency'),
    ('3862dd3c-fe34-5167-ac73-3a90bc39d70b', 'evacuation'),
    ('3862dd3c-fe34-5167-ac73-3a90bc39d70b', 'flood'),
    ('3862dd3c-fe34-5167-ac73-3a90bc39d70b', 'wildfire'),
    ('ea2db024-cc8d-5780-acc4-7ca182b9c938', 'income tax'),
    ('ea2db024-cc8d-5780-acc4-7ca182b9c938', 'property tax'),
    ('ea2db024-cc8d-5780-acc4-7ca182b9c938', 'pst'),
    ('ea2db024-cc8d-5780-acc4-7ca182b9c938', 'sales tax'),
    ('ea2db024-cc8d-5780-acc4-7ca182b9c938', 'tax'),
    ('ea2db024-cc8d-5780-acc4-7ca182b9c938', 'tax credit'),
    ('10e51dcd-d26e-5486-949d-46dc512a20f5', 'zz test topic'),
    ('8c72e515-2714-50c0-89e0-b9b494db3d2c', 'zz ended topic'),
    ('8c72e515-2714-50c0-89e0-b9b494db3d2c', 'zz test topic'),
    ('47c6e99b-193c-55d5-8643-8c7426aef950', 'zz future topic'),
    ('47c6e99b-193c-55d5-8643-8c7426aef950', 'zz test topic')
) AS v (topic_public_id, term)
JOIN directory.topic t ON t.public_id = v.topic_public_id::uuid;

INSERT INTO directory.program
    (public_id, organization_id, organizational_unit_id, name, description, is_urgent, is_available_24h, entry_is_public,
     effective_date, end_date)
SELECT v.public_id::uuid, o.id, u.id, v.name, v.description, v.is_urgent, v.is_available_24h, v.entry_is_public,
       v.effective_date::timestamptz, v.end_date::timestamptz
FROM (VALUES
    ('c76bbfd7-5924-59d9-9c73-4bee6963b437', 'HLTH', NULL, 'Vital Statistics Agency', 'Certificates, birth registration, legal name changes and records of births, deaths and marriages.', false, false, true, '2020-01-01', NULL),
    ('5a84f9ee-ff1c-569c-b22e-7f78231494ac', 'PSEL', NULL, 'StudentAid BC', 'Student loans, grants and application status. Weekdays 9 am to 4 pm.', false, false, true, '2020-01-01', NULL),
    ('c62ee914-ff08-5ca7-bedf-e319a463de45', 'ECC', NULL, 'Transcripts and certificates', 'K to 12 transcripts and graduation certificates.', false, false, true, '2020-01-01', NULL),
    ('a1abc83e-5c14-5322-857b-7785fce3ef86', 'ECC', NULL, 'Scholarships and awards', 'Provincial scholarships for K to 12 students.', false, false, true, '2020-01-01', NULL),
    ('a6043e6f-63b3-5bc3-8eb5-5f76e413096e', 'PSEL', NULL, 'Employment Standards Branch', 'Wages, hours, time off and complaints about employers. Weekdays 7:30 am to 5 pm, in the language of your choice.', false, false, true, '2020-01-01', NULL),
    ('579c1c64-408d-53e9-9edf-5dba19c1e682', 'PSEL', NULL, 'Workers'' Advisers Office', 'Help with workers'' compensation claims.', false, false, true, '2020-01-01', NULL),
    ('1a449e69-8050-51f2-b4d3-0165e0750aca', 'ENV', NULL, 'Report All Poachers and Polluters (RAPP)', 'Report fish, wildlife or environmental violations, or dangerous wildlife.', true, true, true, '2020-01-01', NULL),
    ('daddb92b-e774-5cd5-b738-2040d442840f', 'CFD', NULL, 'Report child abuse or neglect', 'Call 9-1-1 if a child is in immediate danger.', true, true, true, '2020-01-01', NULL),
    ('3278f4d2-2314-584e-9f30-ec618d393f28', 'SD', NULL, 'Income and disability assistance', 'Apply for or ask about income assistance, disability assistance and the BC Bus Pass.', false, false, true, '2020-01-01', NULL),
    ('aadb3ab5-22fb-5b67-880f-f455d8b72338', 'HLTH', NULL, 'HealthLink BC', 'Health advice from nurses, pharmacists and dietitians, in more than 130 languages.', false, true, true, '2020-01-01', NULL),
    ('12b31719-f9e9-5b2d-999c-67c073f9dacd', 'HLTH', NULL, 'Medical Services Plan and PharmaCare (Health Insurance BC)', 'Enrol in MSP, update coverage or ask about PharmaCare.', false, false, true, '2020-01-01', NULL),
    ('8aab340c-ffde-54e0-b72d-94bee8382214', 'HLTH', NULL, 'Patient and client relations', 'Questions or concerns about the health care system.', false, false, true, '2020-01-01', NULL),
    ('c958cf7b-45e0-5639-a3b7-4fb72e4998d1', 'LGHSC', NULL, 'Residential Tenancy Branch', 'Rights and responsibilities for landlords and tenants, and dispute resolution. Weekdays 9 am to 4 pm.', false, false, true, '2020-01-01', NULL),
    ('d4605128-2e22-5551-9869-84e2dbfd604c', 'PSSG', NULL, 'VictimLinkBC', 'Support and referrals for victims of crime. Call or text, in up to 150 languages.', true, true, true, '2020-01-01', NULL),
    ('4575f06b-a5ea-53eb-8b28-beb0eba51db7', 'PSSG', NULL, 'Crime Victim Assistance Program', 'Financial help for victims of crime, their families and some witnesses.', false, false, true, '2020-01-01', NULL),
    ('55bfc98a-af18-5fdf-a3ac-b3e75b63b91a', 'PSSG', NULL, 'Victim Safety Unit', 'Updates about the person charged with or convicted of a crime against you.', false, false, true, '2020-01-01', NULL),
    ('cef6e464-f1ce-5fad-8cd8-cdbabd902f73', 'FOR', '9aa1b026-8cfb-5bd6-a57f-946847e88d69', 'Report a wildfire', 'Report a wildfire, smoke or risky behaviour that could start one.', true, false, true, '2020-01-01', NULL),
    ('30fd4f9c-dba3-56fd-a014-87011386a737', 'FOR', '9aa1b026-8cfb-5bd6-a57f-946847e88d69', 'Wildfire information line', 'General questions about current wildfires.', false, false, true, '2020-01-01', NULL),
    ('0df7466a-8e04-5308-802a-086d0c8b16f4', 'FOR', '9aa1b026-8cfb-5bd6-a57f-946847e88d69', 'Burn registration line', 'Get a registration number for a large open burn.', false, false, true, '2020-01-01', NULL),
    ('e1588d6e-b41c-5383-a087-3fd8a762a6f8', 'FIN', NULL, 'Provincial tax questions and eTaxBC', 'PST and other provincial taxes, and help with eTaxBC. Weekdays 8:30 am to 4:20 pm.', false, false, true, '2020-01-01', NULL),
    ('8186e06b-64e5-5905-be4e-2f5bbf5dee2b', 'FIN', NULL, 'Report tax non-compliance', 'Anonymous tips about people or businesses not following B.C. tax laws.', false, true, true, '2020-01-01', NULL),
    ('a874f646-6cd2-5adb-a661-09381413ffa0', 'ZZ-TEST-A', NULL, 'ZZ Test program (not public)', 'Synthetic seed row for testing; not a real program.', false, false, false, '2020-01-01', NULL),
    ('c94253c5-1058-5e0c-b956-ef350c2b57dd', 'ZZ-TEST-A', NULL, 'ZZ Test program (ended)', 'Synthetic seed row for testing; not a real program.', false, false, true, '2000-01-01', '2011-01-01'),
    ('fe76477c-6cc1-5ecf-9d3f-31998df6fceb', 'ZZ-TEST-A', NULL, 'ZZ Test program (future)', 'Synthetic seed row for testing; not a real program.', false, false, true, '2099-01-01', NULL),
    ('9c4fad8b-1cd4-5000-a52d-fa496db25dc7', 'ZZ-TEST-A', '26228cef-6099-5587-9945-74bcdf950135', 'ZZ Test program (public, non-public unit)', 'Synthetic seed row for testing; not a real program.', false, false, true, '2020-01-01', NULL),
    ('be12a5bf-fe19-5331-b612-b40f53d9a15a', 'ZZ-TEST-C', 'fbaa7ab9-f66f-5d54-b06d-ecc22c2c9014', 'ZZ Test program (ended with its ministry)', 'Synthetic seed row for testing; not a real program.', false, false, true, '2000-01-01', '2011-01-01'),
    ('9ef16b70-8457-5c51-9e0d-29662a7c43f6', 'ZZ-TEST-A', '29eb1563-f556-5cbc-9963-4a6c24f7e8b1', 'ZZ Test program (three-level unit tree)', 'Synthetic seed row for testing; not a real program.', false, false, true, '2020-01-01', NULL)
) AS v (public_id, organization_code, unit_public_id, name, description, is_urgent, is_available_24h, entry_is_public,
         effective_date, end_date)
JOIN directory.organization o ON o.organization_code = v.organization_code
LEFT JOIN directory.organizational_unit u ON u.public_id = v.unit_public_id::uuid;

INSERT INTO directory.program_topic (program_id, topic_id)
SELECT p.id, t.id
FROM (VALUES
    ('c76bbfd7-5924-59d9-9c73-4bee6963b437', '9041b22e-ff18-5767-9e13-f6bca3184ec0'),
    ('5a84f9ee-ff1c-569c-b22e-7f78231494ac', '927c6f5f-cfdf-5783-a973-6726fc79d503'),
    ('c62ee914-ff08-5ca7-bedf-e319a463de45', '927c6f5f-cfdf-5783-a973-6726fc79d503'),
    ('a1abc83e-5c14-5322-857b-7785fce3ef86', '927c6f5f-cfdf-5783-a973-6726fc79d503'),
    ('a6043e6f-63b3-5bc3-8eb5-5f76e413096e', '14a6202a-2033-51dd-8389-d3710a9793dc'),
    ('579c1c64-408d-53e9-9edf-5dba19c1e682', '14a6202a-2033-51dd-8389-d3710a9793dc'),
    ('1a449e69-8050-51f2-b4d3-0165e0750aca', 'c60e1e35-1445-56fd-bc2b-912d8bb4f897'),
    ('daddb92b-e774-5cd5-b738-2040d442840f', 'b005b221-c68f-5575-9c05-42c9dcb3a017'),
    ('3278f4d2-2314-584e-9f30-ec618d393f28', 'b005b221-c68f-5575-9c05-42c9dcb3a017'),
    ('aadb3ab5-22fb-5b67-880f-f455d8b72338', 'a015681f-3550-527e-873e-7c2e10a398c5'),
    ('12b31719-f9e9-5b2d-999c-67c073f9dacd', 'a015681f-3550-527e-873e-7c2e10a398c5'),
    ('8aab340c-ffde-54e0-b72d-94bee8382214', 'a015681f-3550-527e-873e-7c2e10a398c5'),
    ('c958cf7b-45e0-5639-a3b7-4fb72e4998d1', '97786607-f265-52ce-a8cf-9614184a9a88'),
    ('d4605128-2e22-5551-9869-84e2dbfd604c', 'ca5bcfb1-bd39-59ca-ad56-57ed7494056c'),
    ('4575f06b-a5ea-53eb-8b28-beb0eba51db7', 'ca5bcfb1-bd39-59ca-ad56-57ed7494056c'),
    ('55bfc98a-af18-5fdf-a3ac-b3e75b63b91a', 'ca5bcfb1-bd39-59ca-ad56-57ed7494056c'),
    ('cef6e464-f1ce-5fad-8cd8-cdbabd902f73', '3862dd3c-fe34-5167-ac73-3a90bc39d70b'),
    ('30fd4f9c-dba3-56fd-a014-87011386a737', '3862dd3c-fe34-5167-ac73-3a90bc39d70b'),
    ('0df7466a-8e04-5308-802a-086d0c8b16f4', '3862dd3c-fe34-5167-ac73-3a90bc39d70b'),
    ('e1588d6e-b41c-5383-a087-3fd8a762a6f8', 'ea2db024-cc8d-5780-acc4-7ca182b9c938'),
    ('8186e06b-64e5-5905-be4e-2f5bbf5dee2b', 'ea2db024-cc8d-5780-acc4-7ca182b9c938'),
    ('a874f646-6cd2-5adb-a661-09381413ffa0', '10e51dcd-d26e-5486-949d-46dc512a20f5'),
    ('c94253c5-1058-5e0c-b956-ef350c2b57dd', '8c72e515-2714-50c0-89e0-b9b494db3d2c'),
    ('fe76477c-6cc1-5ecf-9d3f-31998df6fceb', '47c6e99b-193c-55d5-8643-8c7426aef950'),
    ('9c4fad8b-1cd4-5000-a52d-fa496db25dc7', '10e51dcd-d26e-5486-949d-46dc512a20f5'),
    ('9c4fad8b-1cd4-5000-a52d-fa496db25dc7', '8c72e515-2714-50c0-89e0-b9b494db3d2c'),
    ('be12a5bf-fe19-5331-b612-b40f53d9a15a', '8c72e515-2714-50c0-89e0-b9b494db3d2c'),
    ('9ef16b70-8457-5c51-9e0d-29662a7c43f6', '10e51dcd-d26e-5486-949d-46dc512a20f5')
) AS v (program_public_id, topic_public_id)
JOIN directory.program p ON p.public_id = v.program_public_id::uuid
JOIN directory.topic t ON t.public_id = v.topic_public_id::uuid;

INSERT INTO directory.program_search_term (program_id, term)
SELECT p.id, v.term
FROM (VALUES
    ('c76bbfd7-5924-59d9-9c73-4bee6963b437', 'birth certificate'),
    ('c76bbfd7-5924-59d9-9c73-4bee6963b437', 'change my name'),
    ('c76bbfd7-5924-59d9-9c73-4bee6963b437', 'death certificate'),
    ('c76bbfd7-5924-59d9-9c73-4bee6963b437', 'marriage certificate'),
    ('c76bbfd7-5924-59d9-9c73-4bee6963b437', 'marriage licence'),
    ('c76bbfd7-5924-59d9-9c73-4bee6963b437', 'name change'),
    ('c76bbfd7-5924-59d9-9c73-4bee6963b437', 'vital statistics'),
    ('5a84f9ee-ff1c-569c-b22e-7f78231494ac', 'student aid'),
    ('5a84f9ee-ff1c-569c-b22e-7f78231494ac', 'student grant'),
    ('5a84f9ee-ff1c-569c-b22e-7f78231494ac', 'student loan'),
    ('5a84f9ee-ff1c-569c-b22e-7f78231494ac', 'studentaid'),
    ('5a84f9ee-ff1c-569c-b22e-7f78231494ac', 'tuition'),
    ('c62ee914-ff08-5ca7-bedf-e319a463de45', 'diploma'),
    ('c62ee914-ff08-5ca7-bedf-e319a463de45', 'dogwood'),
    ('c62ee914-ff08-5ca7-bedf-e319a463de45', 'graduation certificate'),
    ('c62ee914-ff08-5ca7-bedf-e319a463de45', 'high school transcript'),
    ('c62ee914-ff08-5ca7-bedf-e319a463de45', 'report card'),
    ('c62ee914-ff08-5ca7-bedf-e319a463de45', 'transcript'),
    ('a1abc83e-5c14-5322-857b-7785fce3ef86', 'award'),
    ('a1abc83e-5c14-5322-857b-7785fce3ef86', 'bursary'),
    ('a1abc83e-5c14-5322-857b-7785fce3ef86', 'grade 12'),
    ('a1abc83e-5c14-5322-857b-7785fce3ef86', 'scholarship'),
    ('a6043e6f-63b3-5bc3-8eb5-5f76e413096e', 'minimum wage'),
    ('a6043e6f-63b3-5bc3-8eb5-5f76e413096e', 'overtime'),
    ('a6043e6f-63b3-5bc3-8eb5-5f76e413096e', 'severance'),
    ('a6043e6f-63b3-5bc3-8eb5-5f76e413096e', 'termination'),
    ('a6043e6f-63b3-5bc3-8eb5-5f76e413096e', 'unpaid wages'),
    ('a6043e6f-63b3-5bc3-8eb5-5f76e413096e', 'vacation pay'),
    ('a6043e6f-63b3-5bc3-8eb5-5f76e413096e', 'workplace complaint'),
    ('579c1c64-408d-53e9-9edf-5dba19c1e682', 'compensation claim'),
    ('579c1c64-408d-53e9-9edf-5dba19c1e682', 'injured at work'),
    ('579c1c64-408d-53e9-9edf-5dba19c1e682', 'wcb'),
    ('579c1c64-408d-53e9-9edf-5dba19c1e682', 'workers compensation'),
    ('579c1c64-408d-53e9-9edf-5dba19c1e682', 'workplace injury'),
    ('579c1c64-408d-53e9-9edf-5dba19c1e682', 'worksafebc'),
    ('1a449e69-8050-51f2-b4d3-0165e0750aca', 'bear'),
    ('1a449e69-8050-51f2-b4d3-0165e0750aca', 'conservation officer'),
    ('1a449e69-8050-51f2-b4d3-0165e0750aca', 'cougar'),
    ('1a449e69-8050-51f2-b4d3-0165e0750aca', 'dangerous wildlife'),
    ('1a449e69-8050-51f2-b4d3-0165e0750aca', 'illegal dumping'),
    ('1a449e69-8050-51f2-b4d3-0165e0750aca', 'illegal hunting'),
    ('1a449e69-8050-51f2-b4d3-0165e0750aca', 'poaching'),
    ('1a449e69-8050-51f2-b4d3-0165e0750aca', 'pollution'),
    ('1a449e69-8050-51f2-b4d3-0165e0750aca', 'rapp'),
    ('daddb92b-e774-5cd5-b738-2040d442840f', 'child abuse'),
    ('daddb92b-e774-5cd5-b738-2040d442840f', 'child neglect'),
    ('daddb92b-e774-5cd5-b738-2040d442840f', 'child protection'),
    ('daddb92b-e774-5cd5-b738-2040d442840f', 'child welfare'),
    ('daddb92b-e774-5cd5-b738-2040d442840f', 'unsafe child'),
    ('3278f4d2-2314-584e-9f30-ec618d393f28', 'bus pass'),
    ('3278f4d2-2314-584e-9f30-ec618d393f28', 'disability assistance'),
    ('3278f4d2-2314-584e-9f30-ec618d393f28', 'income assistance'),
    ('3278f4d2-2314-584e-9f30-ec618d393f28', 'pwd'),
    ('3278f4d2-2314-584e-9f30-ec618d393f28', 'social assistance'),
    ('3278f4d2-2314-584e-9f30-ec618d393f28', 'welfare'),
    ('aadb3ab5-22fb-5b67-880f-f455d8b72338', '811'),
    ('aadb3ab5-22fb-5b67-880f-f455d8b72338', 'dietitian'),
    ('aadb3ab5-22fb-5b67-880f-f455d8b72338', 'find a doctor'),
    ('aadb3ab5-22fb-5b67-880f-f455d8b72338', 'health advice'),
    ('aadb3ab5-22fb-5b67-880f-f455d8b72338', 'nurse'),
    ('aadb3ab5-22fb-5b67-880f-f455d8b72338', 'pharmacist'),
    ('aadb3ab5-22fb-5b67-880f-f455d8b72338', 'symptoms'),
    ('12b31719-f9e9-5b2d-999c-67c073f9dacd', 'care card'),
    ('12b31719-f9e9-5b2d-999c-67c073f9dacd', 'fair pharmacare'),
    ('12b31719-f9e9-5b2d-999c-67c073f9dacd', 'health card'),
    ('12b31719-f9e9-5b2d-999c-67c073f9dacd', 'medical coverage'),
    ('12b31719-f9e9-5b2d-999c-67c073f9dacd', 'msp'),
    ('12b31719-f9e9-5b2d-999c-67c073f9dacd', 'pharmacare'),
    ('12b31719-f9e9-5b2d-999c-67c073f9dacd', 'prescription coverage'),
    ('8aab340c-ffde-54e0-b72d-94bee8382214', 'health care complaint'),
    ('8aab340c-ffde-54e0-b72d-94bee8382214', 'health care concern'),
    ('8aab340c-ffde-54e0-b72d-94bee8382214', 'patient complaint'),
    ('8aab340c-ffde-54e0-b72d-94bee8382214', 'patient feedback'),
    ('c958cf7b-45e0-5639-a3b7-4fb72e4998d1', 'damage deposit'),
    ('c958cf7b-45e0-5639-a3b7-4fb72e4998d1', 'dispute resolution'),
    ('c958cf7b-45e0-5639-a3b7-4fb72e4998d1', 'eviction'),
    ('c958cf7b-45e0-5639-a3b7-4fb72e4998d1', 'landlord'),
    ('c958cf7b-45e0-5639-a3b7-4fb72e4998d1', 'rent increase'),
    ('c958cf7b-45e0-5639-a3b7-4fb72e4998d1', 'renting'),
    ('c958cf7b-45e0-5639-a3b7-4fb72e4998d1', 'rtb'),
    ('c958cf7b-45e0-5639-a3b7-4fb72e4998d1', 'tenant'),
    ('d4605128-2e22-5551-9869-84e2dbfd604c', 'domestic violence'),
    ('d4605128-2e22-5551-9869-84e2dbfd604c', 'sexual assault'),
    ('d4605128-2e22-5551-9869-84e2dbfd604c', 'victim of crime'),
    ('d4605128-2e22-5551-9869-84e2dbfd604c', 'victim services'),
    ('d4605128-2e22-5551-9869-84e2dbfd604c', 'victim support'),
    ('4575f06b-a5ea-53eb-8b28-beb0eba51db7', 'compensation'),
    ('4575f06b-a5ea-53eb-8b28-beb0eba51db7', 'counselling'),
    ('4575f06b-a5ea-53eb-8b28-beb0eba51db7', 'cvap'),
    ('4575f06b-a5ea-53eb-8b28-beb0eba51db7', 'financial assistance'),
    ('4575f06b-a5ea-53eb-8b28-beb0eba51db7', 'victim benefits'),
    ('4575f06b-a5ea-53eb-8b28-beb0eba51db7', 'victim of crime'),
    ('55bfc98a-af18-5fdf-a3ac-b3e75b63b91a', 'court update'),
    ('55bfc98a-af18-5fdf-a3ac-b3e75b63b91a', 'offender release'),
    ('55bfc98a-af18-5fdf-a3ac-b3e75b63b91a', 'protection order'),
    ('55bfc98a-af18-5fdf-a3ac-b3e75b63b91a', 'victim notification'),
    ('55bfc98a-af18-5fdf-a3ac-b3e75b63b91a', 'vsu'),
    ('cef6e464-f1ce-5fad-8cd8-cdbabd902f73', 'forest fire'),
    ('cef6e464-f1ce-5fad-8cd8-cdbabd902f73', 'grass fire'),
    ('cef6e464-f1ce-5fad-8cd8-cdbabd902f73', 'report a fire'),
    ('cef6e464-f1ce-5fad-8cd8-cdbabd902f73', 'smoke'),
    ('cef6e464-f1ce-5fad-8cd8-cdbabd902f73', 'wildfire'),
    ('30fd4f9c-dba3-56fd-a014-87011386a737', 'current wildfires'),
    ('30fd4f9c-dba3-56fd-a014-87011386a737', 'fire ban'),
    ('30fd4f9c-dba3-56fd-a014-87011386a737', 'fire danger rating'),
    ('30fd4f9c-dba3-56fd-a014-87011386a737', 'wildfire status'),
    ('30fd4f9c-dba3-56fd-a014-87011386a737', 'wildfire update'),
    ('0df7466a-8e04-5308-802a-086d0c8b16f4', 'burn permit'),
    ('0df7466a-8e04-5308-802a-086d0c8b16f4', 'burn registration number'),
    ('0df7466a-8e04-5308-802a-086d0c8b16f4', 'open burning'),
    ('0df7466a-8e04-5308-802a-086d0c8b16f4', 'pile burning'),
    ('0df7466a-8e04-5308-802a-086d0c8b16f4', 'slash burn'),
    ('e1588d6e-b41c-5383-a087-3fd8a762a6f8', 'etaxbc'),
    ('e1588d6e-b41c-5383-a087-3fd8a762a6f8', 'property transfer tax'),
    ('e1588d6e-b41c-5383-a087-3fd8a762a6f8', 'provincial sales tax'),
    ('e1588d6e-b41c-5383-a087-3fd8a762a6f8', 'pst'),
    ('e1588d6e-b41c-5383-a087-3fd8a762a6f8', 'sales tax'),
    ('e1588d6e-b41c-5383-a087-3fd8a762a6f8', 'tax question'),
    ('8186e06b-64e5-5905-be4e-2f5bbf5dee2b', 'tax cheat'),
    ('8186e06b-64e5-5905-be4e-2f5bbf5dee2b', 'tax evasion'),
    ('8186e06b-64e5-5905-be4e-2f5bbf5dee2b', 'tax fraud'),
    ('8186e06b-64e5-5905-be4e-2f5bbf5dee2b', 'tax tip'),
    ('8186e06b-64e5-5905-be4e-2f5bbf5dee2b', 'unpaid tax'),
    ('a874f646-6cd2-5adb-a661-09381413ffa0', 'zz not public'),
    ('a874f646-6cd2-5adb-a661-09381413ffa0', 'zz test'),
    ('c94253c5-1058-5e0c-b956-ef350c2b57dd', 'zz ended'),
    ('c94253c5-1058-5e0c-b956-ef350c2b57dd', 'zz test'),
    ('fe76477c-6cc1-5ecf-9d3f-31998df6fceb', 'zz future'),
    ('fe76477c-6cc1-5ecf-9d3f-31998df6fceb', 'zz test'),
    ('9c4fad8b-1cd4-5000-a52d-fa496db25dc7', 'zz non-public unit'),
    ('9c4fad8b-1cd4-5000-a52d-fa496db25dc7', 'zz test'),
    ('be12a5bf-fe19-5331-b612-b40f53d9a15a', 'zz ended ministry'),
    ('be12a5bf-fe19-5331-b612-b40f53d9a15a', 'zz test'),
    ('9ef16b70-8457-5c51-9e0d-29662a7c43f6', 'zz test'),
    ('9ef16b70-8457-5c51-9e0d-29662a7c43f6', 'zz unit tree')
) AS v (program_public_id, term)
JOIN directory.program p ON p.public_id = v.program_public_id::uuid;

INSERT INTO directory.program_contact_method (program_id, display_order, label, value)
SELECT p.id, v.display_order, v.label, v.value
FROM (VALUES
    ('c76bbfd7-5924-59d9-9c73-4bee6963b437', 1, 'In B.C. Toll Free', '1-888-876-1633'),
    ('c76bbfd7-5924-59d9-9c73-4bee6963b437', 2, 'Outside of B.C. Office', '250-952-2681'),
    ('c76bbfd7-5924-59d9-9c73-4bee6963b437', 3, 'Mail', 'PO Box 9657 Stn Prov Govt, Victoria BC V8W 9P3'),
    ('5a84f9ee-ff1c-569c-b22e-7f78231494ac', 1, 'Toll-free from within Canada and the US', '1-800-561-1818'),
    ('5a84f9ee-ff1c-569c-b22e-7f78231494ac', 2, 'From outside North America', '+1-778-309-4621'),
    ('5a84f9ee-ff1c-569c-b22e-7f78231494ac', 3, 'Email', 'StudentAidBC@gov.bc.ca'),
    ('5a84f9ee-ff1c-569c-b22e-7f78231494ac', 4, 'Mail', 'PO Box 9173 Stn Prov Govt, Victoria BC V8W 9H7'),
    ('c62ee914-ff08-5ca7-bedf-e319a463de45', 1, 'Email', 'Student.Certification@gov.bc.ca'),
    ('a1abc83e-5c14-5322-857b-7785fce3ef86', 1, 'Email', 'Awards@gov.bc.ca'),
    ('a6043e6f-63b3-5bc3-8eb5-5f76e413096e', 1, 'Toll free', '1-833-236-3700'),
    ('a6043e6f-63b3-5bc3-8eb5-5f76e413096e', 2, 'Text', '604-660-2421'),
    ('a6043e6f-63b3-5bc3-8eb5-5f76e413096e', 3, 'Mail', 'PO Box 9570 Stn Prov Govt, Victoria BC V8W 9K1'),
    ('579c1c64-408d-53e9-9edf-5dba19c1e682', 1, 'Phone', '604-335-5931'),
    ('579c1c64-408d-53e9-9edf-5dba19c1e682', 2, 'Toll free', '1-800-663-4261'),
    ('1a449e69-8050-51f2-b4d3-0165e0750aca', 1, 'Toll free in B.C.', '1-877-952-7277'),
    ('daddb92b-e774-5cd5-b738-2040d442840f', 1, 'Toll free', '1-800-663-9122'),
    ('daddb92b-e774-5cd5-b738-2040d442840f', 2, 'Helpline for Children', '1-877-631-8282'),
    ('3278f4d2-2314-584e-9f30-ec618d393f28', 1, 'Toll free', '1-866-866-0800'),
    ('aadb3ab5-22fb-5b67-880f-f455d8b72338', 1, 'Phone', '8-1-1'),
    ('aadb3ab5-22fb-5b67-880f-f455d8b72338', 2, 'If 8-1-1 does not connect', '604-215-8110'),
    ('aadb3ab5-22fb-5b67-880f-f455d8b72338', 3, 'Video Relay Services (VRS)', '604-215-5101'),
    ('aadb3ab5-22fb-5b67-880f-f455d8b72338', 4, 'TTY', '7-1-1'),
    ('aadb3ab5-22fb-5b67-880f-f455d8b72338', 5, 'Email', 'healthlinkbc@gov.bc.ca'),
    ('12b31719-f9e9-5b2d-999c-67c073f9dacd', 1, 'Lower Mainland', '604-683-7151'),
    ('12b31719-f9e9-5b2d-999c-67c073f9dacd', 2, 'Elsewhere in B.C.', '1-800-663-7100'),
    ('12b31719-f9e9-5b2d-999c-67c073f9dacd', 3, 'Telephone for the Deaf', '711'),
    ('12b31719-f9e9-5b2d-999c-67c073f9dacd', 4, 'Email', 'mspenquiries@hibc.gov.bc.ca'),
    ('12b31719-f9e9-5b2d-999c-67c073f9dacd', 5, 'Mail (Health Insurance BC)', 'PO Box 9035 Stn Prov Govt, Victoria BC V8W 9E3'),
    ('12b31719-f9e9-5b2d-999c-67c073f9dacd', 6, 'Mail (Fair PharmaCare Administration)', 'PO Box 9655 Stn Prov Govt, Victoria BC V8W 9P2'),
    ('8aab340c-ffde-54e0-b72d-94bee8382214', 1, 'Victoria', '250-952-1891'),
    ('8aab340c-ffde-54e0-b72d-94bee8382214', 2, 'Toll-free within B.C.', '1-833-552-1891'),
    ('8aab340c-ffde-54e0-b72d-94bee8382214', 3, 'Email', 'HLTH.Health@gov.bc.ca'),
    ('c958cf7b-45e0-5639-a3b7-4fb72e4998d1', 1, 'Lower Mainland', '604-660-1020'),
    ('c958cf7b-45e0-5639-a3b7-4fb72e4998d1', 2, 'Victoria', '250-387-1602'),
    ('c958cf7b-45e0-5639-a3b7-4fb72e4998d1', 3, 'Elsewhere in B.C.', '1-800-665-8779'),
    ('c958cf7b-45e0-5639-a3b7-4fb72e4998d1', 4, 'Email', 'HSRTO@gov.bc.ca'),
    ('c958cf7b-45e0-5639-a3b7-4fb72e4998d1', 5, 'Mail', '400-5021 Kingsway, Burnaby BC V5H 4A5'),
    ('d4605128-2e22-5551-9869-84e2dbfd604c', 1, 'Call or text', '1-800-563-0808'),
    ('d4605128-2e22-5551-9869-84e2dbfd604c', 2, 'Email', '211-VictimLinkBC@uwbc.ca'),
    ('4575f06b-a5ea-53eb-8b28-beb0eba51db7', 1, 'Lower Mainland', '604-660-3888'),
    ('4575f06b-a5ea-53eb-8b28-beb0eba51db7', 2, 'Toll free', '1-866-660-3888'),
    ('4575f06b-a5ea-53eb-8b28-beb0eba51db7', 3, 'Email', 'CVAP@gov.bc.ca'),
    ('4575f06b-a5ea-53eb-8b28-beb0eba51db7', 4, 'Mail', 'PO Box 5550 Station Terminal, Vancouver BC V6B 1H1'),
    ('55bfc98a-af18-5fdf-a3ac-b3e75b63b91a', 1, 'Phone', '604-660-0316'),
    ('55bfc98a-af18-5fdf-a3ac-b3e75b63b91a', 2, 'Toll free', '1-877-315-8822'),
    ('cef6e464-f1ce-5fad-8cd8-cdbabd902f73', 1, 'Toll free', '1-800-663-5555'),
    ('cef6e464-f1ce-5fad-8cd8-cdbabd902f73', 2, 'From a cell phone', '*5555'),
    ('30fd4f9c-dba3-56fd-a014-87011386a737', 1, 'Automated general information line', '1-888-336-7378'),
    ('0df7466a-8e04-5308-802a-086d0c8b16f4', 1, 'Toll free', '1-888-797-1717'),
    ('0df7466a-8e04-5308-802a-086d0c8b16f4', 2, 'Email', 'HPR.1800@gov.bc.ca'),
    ('e1588d6e-b41c-5383-a087-3fd8a762a6f8', 1, 'Toll free', '1-877-388-4440'),
    ('e1588d6e-b41c-5383-a087-3fd8a762a6f8', 2, 'Email', 'CTBTaxQuestions@gov.bc.ca'),
    ('8186e06b-64e5-5905-be4e-2f5bbf5dee2b', 1, 'Toll free', '1-877-977-0858'),
    ('a874f646-6cd2-5adb-a661-09381413ffa0', 1, 'Phone', '250-555-0101'),
    ('c94253c5-1058-5e0c-b956-ef350c2b57dd', 1, 'Phone', '250-555-0102'),
    ('fe76477c-6cc1-5ecf-9d3f-31998df6fceb', 1, 'Email', 'future@zz-test.example'),
    ('9c4fad8b-1cd4-5000-a52d-fa496db25dc7', 1, 'Phone', '250-555-0104'),
    ('9c4fad8b-1cd4-5000-a52d-fa496db25dc7', 2, 'Email', 'program@zz-test.example'),
    ('be12a5bf-fe19-5331-b612-b40f53d9a15a', 1, 'Phone', '250-555-0105'),
    ('9ef16b70-8457-5c51-9e0d-29662a7c43f6', 1, 'Toll free', '1-800-555-0106')
) AS v (program_public_id, display_order, label, value)
JOIN directory.program p ON p.public_id = v.program_public_id::uuid;

COMMIT;
