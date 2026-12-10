import { Link } from '@tanstack/react-router'

export default function NotFound() {
  return (
    <section>
      <h1 className="my-2 text-[32px] leading-tight font-bold">Page not found</h1>
      <p>
        The page you&rsquo;re looking for doesn&rsquo;t exist. <Link to="/">Find a contact</Link>{' '}
        instead.
      </p>
    </section>
  )
}
