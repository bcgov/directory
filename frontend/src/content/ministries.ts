import type { MinistryGroup } from '@directory/shared'

export const browseMinistriesTitle = 'Browse ministries'
export const browseMinistriesLede =
  "See how the B.C. government is organized and find each ministry's leadership and contacts."

export const groupHeadings: Record<MinistryGroup['key'], string> = {
  'premier-office': 'Office of the Premier',
  ministry: 'Ministries',
}

export const leadershipHeading = 'Leadership and offices'
export const roleHeadings = {
  premier: "Premier's office",
  minister: "Minister's office",
  'minister-of-state': 'Ministers of state',
}
export const mailLabel = 'Mail'
export const noOfficeContact = 'No direct office contact published. Use general enquiries.'
export const generalEnquiriesHeading = 'General enquiries'
export const mediaEnquiriesHeading = 'Media enquiries'
export const mediaEnquiriesNote = 'Handled by Government Communications and Public Engagement.'
export const twentyFourHours = '(24 hours)'

// DRAFT wording for UX review. Don't change approved wording without UX.
export const actingTitle = (title: string) => `Acting ${title}`
export const deputyHeading = (positions: number) =>
  positions > 1 ? "Deputy ministers' offices" : "Deputy minister's office"

export const breadcrumbLabel = 'Breadcrumb'
