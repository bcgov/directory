import type { z } from '@directory/shared'
import type { programTopicSchema } from '@directory/shared'

/**
 * INTERIM CONTENT. Program contacts for the splash page, from the mock-up
 * (compiled December 8, 2026 from each program's public gov.bc.ca contact
 * page). Read only through services/directory.ts, which validates it with the
 * shared schema; that module switches to the API once the data model lands,
 * and this file is then deleted.
 */
export const programTopics: z.input<typeof programTopicSchema>[] = [
  {
    id: 'birth-adoption-death-marriage-divorce',
    title: 'Birth, adoption, death, marriage and divorce',
    programs: [
      {
        name: 'Vital Statistics Agency',
        description:
          'Certificates, birth registration, legal name changes and records of births, deaths and marriages.',
        contactMethods: [
          { label: 'Toll free in B.C.', value: '1-888-876-1633' },
          { label: 'Victoria', value: '250-952-2681' },
          { label: 'Mail', value: 'PO Box 9657 Stn Prov Govt, Victoria BC V8W 9P3' },
        ],
      },
    ],
  },
  {
    id: 'education-training',
    title: 'Education and training',
    programs: [
      {
        name: 'StudentAid BC',
        description: 'Student loans, grants and application status. Weekdays 9 am to 4 pm.',
        contactMethods: [
          { label: 'Toll free (Canada and USA)', value: '1-800-561-1818' },
          { label: 'Outside North America', value: '+1-778-309-4621' },
          { label: 'Email', value: 'StudentAidBC@gov.bc.ca' },
          { label: 'Mail', value: 'PO Box 9173 Stn Prov Govt, Victoria BC V8W 9H7' },
        ],
      },
      {
        name: 'Transcripts and certificates',
        description: 'K to 12 transcripts and graduation certificates.',
        contactMethods: [{ label: 'Email', value: 'Student.Certification@gov.bc.ca' }],
      },
      {
        name: 'Scholarships and awards',
        description: 'Provincial scholarships for K to 12 students.',
        contactMethods: [{ label: 'Email', value: 'Awards@gov.bc.ca' }],
      },
    ],
  },
  {
    id: 'employment-business-economic-development',
    title: 'Employment, business and economic development',
    programs: [
      {
        name: 'Employment Standards Branch',
        description:
          'Wages, hours, time off and complaints about employers. Weekdays 7:30 am to 5 pm, in the language of your choice.',
        contactMethods: [
          { label: 'Phone', value: '1-833-236-3700' },
          { label: 'Text', value: '604-660-2421' },
          { label: 'Mail', value: 'PO Box 9570 Stn Prov Govt, Victoria BC V8W 9K1' },
        ],
      },
      {
        name: "Workers' Advisers Office",
        description: "Help with workers' compensation claims.",
        contactMethods: [
          { label: 'Phone', value: '604-335-5931' },
          { label: 'Toll free', value: '1-800-663-4261' },
        ],
      },
    ],
  },
  {
    id: 'environmental-protection-sustainability',
    title: 'Environmental protection and sustainability',
    programs: [
      {
        name: 'Report All Poachers and Polluters (RAPP)',
        urgent: true,
        available24h: true,
        description: 'Report fish, wildlife or environmental violations, or dangerous wildlife.',
        contactMethods: [{ label: 'Toll free in B.C.', value: '1-877-952-7277' }],
      },
    ],
  },
  {
    id: 'family-social-supports',
    title: 'Family and social supports',
    programs: [
      {
        name: 'Report child abuse or neglect',
        urgent: true,
        available24h: true,
        description: 'Call 9-1-1 if a child is in immediate danger.',
        contactMethods: [{ label: 'Phone', value: '1-800-663-9122' }],
      },
      {
        name: 'Income and disability assistance',
        description:
          'Apply for or ask about income assistance, disability assistance and the BC Bus Pass.',
        contactMethods: [
          { label: 'Phone', value: '1-866-866-0800' },
          { label: 'TDD (anywhere in B.C.)', value: '711' },
        ],
      },
    ],
  },
  {
    id: 'health',
    title: 'Health',
    programs: [
      {
        name: 'HealthLink BC',
        available24h: true,
        description:
          'Health advice from nurses, pharmacists and dietitians, in more than 130 languages.',
        contactMethods: [
          { label: 'Phone', value: '8-1-1' },
          { label: 'Deaf and hard of hearing', value: '7-1-1' },
          { label: 'If 8-1-1 does not connect', value: '604-215-8110' },
        ],
      },
      {
        name: 'Medical Services Plan and PharmaCare (Health Insurance BC)',
        description: 'Enrol in MSP, update coverage or ask about PharmaCare.',
        contactMethods: [
          { label: 'Lower Mainland', value: '604-683-7151' },
          { label: 'Elsewhere in B.C.', value: '1-800-663-7100' },
          { label: 'Email (general questions only)', value: 'mspenquiries@hibc.gov.bc.ca' },
        ],
      },
      {
        name: 'Patient and client relations',
        description: 'Questions or concerns about the health care system.',
        contactMethods: [
          { label: 'Victoria', value: '250-952-1891' },
          { label: 'Toll free in B.C.', value: '1-833-552-1891' },
          { label: 'Email', value: 'HLTH.Health@gov.bc.ca' },
        ],
      },
    ],
  },
  {
    id: 'housing-tenancy',
    title: 'Housing and tenancy',
    programs: [
      {
        name: 'Residential Tenancy Branch',
        description:
          'Rights and responsibilities for landlords and tenants, and dispute resolution. Weekdays 9 am to 4 pm.',
        contactMethods: [
          { label: 'Lower Mainland', value: '604-660-1020' },
          { label: 'Victoria', value: '250-387-1602' },
          { label: 'Elsewhere in B.C.', value: '1-800-665-8779' },
          { label: 'Email', value: 'HSRTO@gov.bc.ca' },
        ],
      },
    ],
  },
  {
    id: 'law-crime-justice',
    title: 'Law, crime and justice',
    programs: [
      {
        name: 'VictimLinkBC',
        urgent: true,
        available24h: true,
        description:
          'Support and referrals for victims of crime. Call or text, in up to 150 languages.',
        contactMethods: [
          { label: 'Call or text', value: '1-800-563-0808' },
          { label: 'Email', value: '211-VictimLinkBC@uwbc.ca' },
        ],
      },
      {
        name: 'Crime Victim Assistance Program',
        description: 'Financial help for victims of crime, their families and some witnesses.',
        contactMethods: [
          { label: 'Toll free in B.C.', value: '1-866-660-3888' },
          { label: 'Email', value: 'CVAP@gov.bc.ca' },
        ],
      },
      {
        name: 'Victim Safety Unit',
        description: 'Updates about the person charged with or convicted of a crime against you.',
        contactMethods: [
          { label: 'Toll free in Canada', value: '1-877-315-8822' },
          { label: 'Email', value: 'VSUSG@gov.bc.ca' },
        ],
      },
    ],
  },
  {
    id: 'public-safety-emergency-services',
    title: 'Public safety and emergency services',
    programs: [
      {
        name: 'Report a wildfire',
        urgent: true,
        description: 'Report a wildfire, smoke or risky behaviour that could start one.',
        contactMethods: [
          { label: 'Phone', value: '1-800-663-5555' },
          { label: 'From a cell phone', value: '*5555' },
        ],
      },
      {
        name: 'Wildfire information line',
        description: 'General questions about current wildfires.',
        contactMethods: [{ label: 'Phone', value: '1-888-336-7378' }],
      },
      {
        name: 'Burn registration line',
        description: 'Get a registration number for a large open burn.',
        contactMethods: [
          { label: 'Phone', value: '1-888-797-1717' },
          { label: 'Email', value: 'HPR.1800@gov.bc.ca' },
        ],
      },
    ],
  },
  {
    id: 'taxes-tax-credits',
    title: 'Taxes and tax credits',
    programs: [
      {
        name: 'Provincial tax questions and eTaxBC',
        description:
          'PST and other provincial taxes, and help with eTaxBC. Weekdays 8:30 am to 4:20 pm.',
        contactMethods: [
          { label: 'Toll free', value: '1-877-388-4440' },
          { label: 'Email', value: 'CTBTaxQuestions@gov.bc.ca' },
        ],
      },
      {
        name: 'Report tax non-compliance',
        available24h: true,
        description: 'Anonymous tips about people or businesses not following B.C. tax laws.',
        contactMethods: [{ label: 'Phone', value: '1-877-977-0858' }],
      },
    ],
  },
]
