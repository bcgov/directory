import type { MinistryGroup } from '@directory/shared'

export const browseMinistriesTitle = 'Browse ministries'
export const browseMinistriesLede =
  "See how the B.C. government is organized and find each ministry's leadership and contacts."

export const groupHeadings: Record<MinistryGroup['key'], string> = {
  'premier-office': 'Office of the Premier',
  ministry: 'Ministries',
}

export const breadcrumbLabel = 'Breadcrumb'
