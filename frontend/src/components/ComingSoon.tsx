import { Link } from '@tanstack/react-router'
import { SERVICE_BC_PHONE } from './FindContactPage'

export function ComingSoonCallout() {
  return (
    <div className="callout">
      <h2 className="m-0 text-lg font-bold">Coming soon</h2>
      <p className="my-1">
        This part of the directory isn&rsquo;t available yet. <Link to="/">Find a contact</Link> or
        call Service BC at {SERVICE_BC_PHONE}.
      </p>
    </div>
  )
}

/** Placeholder for directory sections that wait on the directory API. */
export default function ComingSoon({ title, lede }: Readonly<{ title: string; lede: string }>) {
  return (
    <section>
      <h1 className="my-2 text-[32px] leading-tight font-bold">{title}</h1>
      <p className="max-w-[760px] text-lg text-text-secondary">{lede}</p>
      <ComingSoonCallout />
    </section>
  )
}
