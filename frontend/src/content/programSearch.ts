export const paginationLabel = 'Pagination'
export const previousPage = 'Previous'
export const nextPage = 'Next'
export const pageOf = (page: number, totalPages: number) => `Page ${page} of ${totalPages}`
export const ministriesHeading = 'Ministries and offices'
export const programsHeading = 'Program contacts'

// DRAFT wording for UX review: the "Acting ..." forms. The plain forms are the prototype's card.
// Don't change approved wording without UX.
export const leadershipLine = (
  role: 'premier' | 'minister' | 'deputy',
  { name, acting }: { name: string; acting: boolean },
) =>
  acting ? `Acting ${role}: ${name}` : `${role.charAt(0).toUpperCase()}${role.slice(1)}: ${name}`
