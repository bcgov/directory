import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import logo from '@/assets/BCID_H_rgb_pos.png'
import SessionTimeout from '@/auth/SessionTimeout'
import { useAuth } from '@/auth/useAuth'
import LoginMenu from './LoginMenu'

const SECTIONS = [
  { to: '/', label: 'Find a contact' },
  { to: '/browse-ministries', label: 'Browse ministries' },
  { to: '/check-a-contact', label: 'Check if a contact is real' },
  { to: '/employee-lookup', label: 'Employee lookup' },
] as const

const FOOTER_LINKS = [
  { href: 'https://www2.gov.bc.ca/gov/content/home/disclaimer', label: 'Disclaimer' },
  { href: 'https://www2.gov.bc.ca/gov/content/home/privacy', label: 'Privacy' },
  {
    href: 'https://www2.gov.bc.ca/gov/content/home/accessible-government',
    label: 'Accessibility',
  },
  { href: 'https://www2.gov.bc.ca/gov/content/home/copyright', label: 'Copyright' },
] as const

export default function Layout({ children }: Readonly<{ children: ReactNode }>) {
  const { isLoggedIn } = useAuth()

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="absolute -left-[999px] z-50 bg-white p-2 focus:top-2 focus:left-2">
        Skip to main content
      </a>

      <header className="border-b-4 border-bc-gold bg-white shadow-[0_2px_4px_rgba(0,0,0,0.08)]">
        <div className="mx-auto flex max-w-page flex-wrap items-center gap-6 px-6 py-2.5">
          <Link to="/" search={{}} className="block">
            <img src={logo} alt="Government of British Columbia" className="block h-14 w-auto" />
          </Link>
          <span aria-hidden="true" className="hidden h-9 w-px bg-border sm:block" />
          <span className="text-xl font-bold text-text">Government directory</span>
          <div className="ml-auto">
            <LoginMenu />
          </div>
        </div>
      </header>

      <nav aria-label="Directory sections" className="border-b border-border bg-bg-grey">
        <ul className="mx-auto flex max-w-page flex-wrap gap-1 px-6">
          {SECTIONS.map((section) => (
            <li key={section.to}>
              <Link
                to={section.to}
                activeOptions={{ exact: section.to !== '/browse-ministries', includeSearch: false }}
                className="block border-b-4 border-transparent px-3.5 py-3 text-text no-underline hover:border-border data-[status=active]:border-bc-blue data-[status=active]:font-bold data-[status=active]:text-bc-blue"
              >
                {section.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <main id="main" className="mx-auto w-full max-w-page flex-1 p-6">
        {children}
      </main>

      <footer className="mt-12 border-t-4 border-bc-gold bg-bc-blue text-white">
        <div className="mx-auto flex max-w-page flex-wrap gap-5 p-6 text-sm">
          <span>Directory information is provided for government business only.</span>
          {FOOTER_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="text-white">
              {link.label}
            </a>
          ))}
        </div>
      </footer>

      {isLoggedIn && <SessionTimeout />}
    </div>
  )
}
