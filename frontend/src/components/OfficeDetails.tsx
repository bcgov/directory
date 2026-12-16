import type { MailAddress, OfficeContact } from '@directory/shared'
import { mailLabel } from '@/content/ministries'
import ContactValue from './ContactValue'

/** The address lines to show: nothing invented, and no empty line. */
export function mailLines({ address1, address2, city, province, postalCode }: MailAddress) {
  const place = [[city, province].filter(Boolean).join(', '), postalCode].filter(Boolean).join(' ')
  return [address1, address2, place].filter((line): line is string => Boolean(line))
}

const styles = {
  row: { list: 'grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5', term: 'text-text-secondary' },
  stacked: { list: 'grid grid-cols-1', term: 'font-bold' },
}

/** An office's mail address and contact methods, labelled as stored. */
export default function OfficeDetails({
  office,
  variant,
  mail = 'first',
}: Readonly<{ office: OfficeContact; variant: keyof typeof styles; mail?: 'first' | 'last' }>) {
  const { list, term } = styles[variant]
  const methods = office.contactMethods.map(({ label, value }, index) => (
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
          <span key={`${index}:${line}`} className="block">
            {line}
          </span>
        ))}
      </dd>
    </div>
  )
  return (
    <dl className={`my-2 text-[15px] ${list}`}>
      {mail === 'first' && address}
      {methods}
      {mail === 'last' && address}
    </dl>
  )
}
