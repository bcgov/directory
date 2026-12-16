import { useId, type ReactNode } from 'react'
import type { MinistryPage, MinistryProgram } from '@directory/shared'
import {
  generalEnquiriesHeading,
  mediaEnquiriesHeading,
  mediaEnquiriesNote,
  twentyFourHours,
} from '@/content/ministries'
import { programsHeading } from '@/content/programSearch'
import { serviceBcHint, serviceBcLines } from '@/content/serviceBc'
import OfficeDetails from './OfficeDetails'

const Rule = () => <hr className="my-4 border-0 border-t border-border" />

const contactOf = (contactMethods: MinistryProgram['contactMethods']) => ({
  mail: null,
  contactMethods,
})

function ProgramName({ program }: Readonly<{ program: MinistryProgram }>) {
  return (
    <p className="m-0 font-bold">
      {program.name}
      {program.available24h && ` ${twentyFourHours}`}
    </p>
  )
}

function Block({ heading, children }: Readonly<{ heading: string; children: ReactNode }>) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="mt-0 mb-2 text-lg font-bold">
        {heading}
      </h2>
      {children}
    </section>
  )
}

export default function MinistrySidePanel({
  page: { generalEnquiries, mediaEnquiries, programs },
}: Readonly<{ page: Pick<MinistryPage, 'generalEnquiries' | 'mediaEnquiries' | 'programs'> }>) {
  const urgent = programs.filter((program) => program.urgent)
  const ordinary = programs.filter((program) => !program.urgent)
  return (
    <div className="rounded bg-bg-grey p-5">
      {urgent.map((program) => (
        <div key={program.publicId}>
          <ProgramName program={program} />
          {program.description && <p className="my-1 text-[15px]">{program.description}</p>}
          <OfficeDetails office={contactOf(program.contactMethods)} variant="stacked" />
          <Rule />
        </div>
      ))}
      <Block heading={generalEnquiriesHeading}>
        {generalEnquiries ? (
          <OfficeDetails office={generalEnquiries} variant="stacked" />
        ) : (
          <>
            <OfficeDetails office={contactOf(serviceBcLines)} variant="stacked" />
            <p className="hint mt-2 mb-0">{serviceBcHint}</p>
          </>
        )}
      </Block>
      {ordinary.length > 0 && (
        <>
          <Rule />
          <Block heading={programsHeading}>
            {ordinary.map((program) => (
              <div key={program.publicId} className="mb-3">
                <ProgramName program={program} />
                <OfficeDetails office={contactOf(program.contactMethods)} variant="stacked" />
              </div>
            ))}
          </Block>
        </>
      )}
      <Rule />
      <Block heading={mediaEnquiriesHeading}>
        {mediaEnquiries && (
          <OfficeDetails office={contactOf(mediaEnquiries.contactMethods)} variant="stacked" />
        )}
        <p className="hint mt-1 mb-0">{mediaEnquiriesNote}</p>
      </Block>
    </div>
  )
}
