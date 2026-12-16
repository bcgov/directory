import type {
  MinistryPage,
  MinistryPosition,
  MinistryProgram,
  OfficeContact,
} from '@directory/shared'
import { toName } from './leadership.mapper'
import type { PageOffice, PagePosition } from './ministries.repository'
import type { OwnedProgramRow } from '../programs/programs.repository'

const ROLES: Record<string, MinistryPosition['role']> = {
  premier: 'premier',
  minister: 'minister',
  minister_of_state: 'minister-of-state',
  deputy_minister: 'deputy-minister',
}

// Named field by field (ADR 0008): a new column is never exposed by accident.
export const toOfficeContact = (office: PageOffice | null): OfficeContact | null => {
  if (!office) return null
  const contactMethods = office.contactMethods.map(({ label, value }) => ({ label, value }))
  const mail = office.mailAddress1
    ? {
        address1: office.mailAddress1,
        address2: office.mailAddress2,
        city: office.mailCity,
        province: office.mailProvince,
        postalCode: office.mailPostalCode,
      }
    : null
  return mail || contactMethods.length > 0 ? { mail, contactMethods } : null
}

/** A position with no current holder is left out, with its office, so a vacancy shows nothing. */
export const toPositions = (positions: PagePosition[]): MinistryPage['positions'] =>
  positions.flatMap(({ positionTypeCode, title, holder, office }) => {
    if (!holder) return []
    const role = ROLES[positionTypeCode]
    if (!role) throw new Error('A position of a type the ministry page does not show was read')
    return [
      {
        role,
        title,
        holder: { name: toName(holder), acting: holder.isActing },
        office: toOfficeContact(office),
      },
    ]
  })

/** The description is for urgent programs only: it can carry safety advice. */
export const toPrograms = (programs: OwnedProgramRow[]): MinistryProgram[] =>
  programs.map((program) => ({
    publicId: program.publicId,
    name: program.name,
    urgent: program.isUrgent,
    available24h: program.isAvailable24h,
    description: program.isUrgent ? program.description : null,
    contactMethods: program.contactMethods.map(({ label, value }) => ({ label, value })),
  }))
