import { officeContact, position } from '@/test/ministries'
import { render, screen, within } from '@/test-utils'
import MinistryLeadership from './MinistryLeadership'

const named = (name: string, title = 'A title', acting = false) =>
  position({ title, holder: { name, acting } })

describe('MinistryLeadership', () => {
  it('shows the heading, and the sections in role order whatever order they arrive in', () => {
    render(
      <MinistryLeadership
        positions={[
          position({ role: 'deputy-minister' }),
          position({ role: 'minister-of-state' }),
          position({ role: 'minister' }),
        ]}
      />,
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Leadership and offices' })).toBeVisible()
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      "Minister's office",
      'Ministers of state',
      "Deputy minister's office",
    ])
  })

  it("calls the premier's section the Premier's office", () => {
    render(<MinistryLeadership positions={[position({ role: 'premier' })]} />)
    expect(screen.getByRole('heading', { level: 3, name: "Premier's office" })).toBeVisible()
  })

  it.each([
    [1, "Deputy minister's office"],
    [2, "Deputy ministers' offices"],
  ])('with %i deputy positions shown, headed %s', (count, heading) => {
    render(
      <MinistryLeadership
        positions={Array.from({ length: count }, (_, i) =>
          position({ role: 'deputy-minister', holder: { name: `Deputy ${i}`, acting: false } }),
        )}
      />,
    )
    expect(screen.getByRole('heading', { level: 3, name: heading })).toBeVisible()
  })

  it('names each section after its heading, and leaves out a role with no position', () => {
    render(<MinistryLeadership positions={[position({ role: 'minister' })]} />)
    expect(screen.getByRole('region', { name: "Minister's office" })).toBeVisible()
    expect(screen.queryByRole('region', { name: 'Ministers of state' })).not.toBeInTheDocument()
  })

  it('shows a holder with the title beneath', () => {
    render(<MinistryLeadership positions={[named('Yarrow Imaginary', 'Minister of Forests')]} />)
    expect(screen.getByRole('heading', { level: 4, name: 'Yarrow Imaginary' })).toBeVisible()
    expect(screen.getByText('Minister of Forests')).toBeVisible()
  })

  it('shows an acting holder as acting, and only that holder', () => {
    render(
      <MinistryLeadership
        positions={[named('Linden Example', 'Associate Deputy Minister', true)]}
      />,
    )
    expect(screen.getByText('Acting Associate Deputy Minister')).toBeVisible()
    expect(screen.getAllByRole('heading', { level: 4 })).toHaveLength(1)
  })

  it('shows the mail address, then the methods with their stored labels, and email as a link', () => {
    render(<MinistryLeadership positions={[position()]} />)
    const labels = screen.getAllByRole('term').map((term) => term.textContent)
    expect(labels).toEqual(['Mail', 'Phone', 'Fax', 'Email'])
    expect(screen.getByText('1 Example Street')).toBeVisible()
    expect(screen.getByText('Victoria, BC V8W 0A1')).toBeVisible()
    expect(screen.getByText('250-555-0111')).toBeVisible()
    expect(screen.getByRole('link', { name: 'office@example.invalid' })).toHaveAttribute(
      'href',
      'mailto:office@example.invalid',
    )
  })

  it('leaves out Mail when the office has no address', () => {
    render(<MinistryLeadership positions={[position({ office: officeContact({ mail: null }) })]} />)
    expect(screen.queryByText('Mail')).not.toBeInTheDocument()
  })

  it('shows the use-general-enquiries message for a position with no office', () => {
    render(<MinistryLeadership positions={[position({ office: null })]} />)
    expect(
      screen.getByText('No direct office contact published. Use general enquiries.'),
    ).toBeVisible()
    expect(screen.queryByRole('term')).not.toBeInTheDocument()
  })

  it('keeps two positions with the same title as two rows, without a duplicate-key warning', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(
      <MinistryLeadership
        positions={[
          named('First Person', 'Deputy Minister'),
          named('Second Person', 'Deputy Minister'),
        ]}
      />,
    )
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(2)
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
  })

  it('shows no "as of" line', () => {
    render(<MinistryLeadership positions={[position()]} />)
    expect(screen.queryByText(/as of/i)).not.toBeInTheDocument()
  })
})
