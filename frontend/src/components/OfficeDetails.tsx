import type { MailAddress, OfficeContact } from '@directory/shared'
import { mailLabel } from '@/content/ministries'
import ContactValue from './ContactValue'

export function mailLines({ address1, address2, city, province, postalCode }: MailAddress) {
  const place = [[city, province].filter(Boolean).join(', '), postalCode].filter(Boolean).join(' ')
  return [address1, address2, place].filter((line): line is string => Boolean(line))
}

const styles = {
  row: {
    list: 'grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5',
    term: 'text-text-secondary',
    mailFirst: true,
  },
  stacked: { list: 'grid grid-cols-1', term: 'font-bold', mailFirst: false },
}

export default function OfficeDetails({
  office,
  variant,
}: Readonly<{ office: OfficeContact; variant: keyof typeof styles }>) {
  const { list, term, mailFirst } = styles[variant]
  const methods = office.contactMethods.map(({ label, value }, index) => (
    // eslint-disable-next-line @eslint-react/no-array-index-key -- static list in API order, never reordered; rows have no unique key
    <div key={`${index}:${label}`} className="contents">
      <dt className={term}>{label}</dt>
      <dd className="m-0 mb-1.5 break-words">
        <ContactValue value={value} />
      </dd>
    </div>
  ))
  const address = office.mail && (
    <div className="contents">
      <dt className={term}>{mailLabel}</dt>
      <dd className="m-0 mb-1.5 break-words">
        {mailLines(office.mail).map((line, index) => (
          // eslint-disable-next-line @eslint-react/no-array-index-key -- static list in API order, never reordered; rows have no unique key
          <span key={`${index}:${line}`} className="block">
            {line}
          </span>
        ))}
      </dd>
    </div>
  )
  return (
    <dl className={`my-2 text-[15px] ${list}`}>
      {mailFirst && address}
      {methods}
      {!mailFirst && address}
    </dl>
  )
}
