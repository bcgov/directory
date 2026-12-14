import { program } from '@/test/programs'
import { render, screen } from '@/test-utils'
import ProgramCard from './ProgramCard'

describe('ProgramCard', () => {
  it('shows a red edge, but no badge, for an urgent program', () => {
    render(<ProgramCard program={program({ urgent: true })} />)
    expect(screen.getByRole('article', { name: /Fire information line/ })).toHaveClass(
      'border-l-danger',
    )
    expect(screen.queryByText('24 hours')).not.toBeInTheDocument()
  })

  it('shows the "24 hours" badge, but no red edge, for a 24-hour program', () => {
    render(<ProgramCard program={program({ available24h: true })} />)
    expect(screen.getByText('24 hours')).toBeInTheDocument()
    expect(screen.getByRole('article')).not.toHaveClass('border-l-danger')
  })

  it('shows neither for an ordinary program', () => {
    render(<ProgramCard program={program()} />)
    expect(screen.getByRole('article')).not.toHaveClass('border-l-danger')
    expect(screen.queryByText('24 hours')).not.toBeInTheDocument()
  })

  it('shows the owning organization as context, when there is one', () => {
    const { rerender } = render(<ProgramCard program={program()} />)
    expect(screen.getByText('Ministry of Wellness and Recreation')).toBeInTheDocument()
    rerender(<ProgramCard program={program({ organizationName: null })} />)
    expect(screen.queryByText('Ministry of Wellness and Recreation')).not.toBeInTheDocument()
  })

  it('links an email address, and shows other values as text', () => {
    render(
      <ProgramCard
        program={program({
          contactMethods: [
            { label: 'Email', value: 'fire@gov.bc.ca' },
            { label: 'Phone', value: '1-800-000-0000' },
          ],
        })}
      />,
    )
    expect(screen.getByRole('link', { name: 'fire@gov.bc.ca' })).toHaveAttribute(
      'href',
      'mailto:fire@gov.bc.ca',
    )
    expect(screen.queryByRole('link', { name: '1-800-000-0000' })).not.toBeInTheDocument()
    expect(screen.getByText('1-800-000-0000')).toBeInTheDocument()
  })
})
