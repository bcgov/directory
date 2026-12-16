import { officeContact, ministryProgram } from '@/test/ministries'
import { render, screen, within } from '@/test-utils'
import MinistrySidePanel from './MinistrySidePanel'

const panel = (overrides: Partial<Parameters<typeof MinistrySidePanel>[0]['page']> = {}) =>
  render(
    <MinistrySidePanel
      page={{ generalEnquiries: null, mediaEnquiries: null, programs: [], ...overrides }}
    />,
  )

const headings = () => screen.getAllByRole('heading').map((heading) => heading.textContent)

describe('MinistrySidePanel', () => {
  describe('general enquiries', () => {
    it("shows the ministry's own office, methods then address, with no Service BC hint", () => {
      panel({ generalEnquiries: officeContact() })
      const region = screen.getByRole('region', { name: 'General enquiries' })
      expect(
        within(region)
          .getAllByRole('term')
          .map((t) => t.textContent),
      ).toEqual(['Phone', 'Fax', 'Email', 'Mail'])
      expect(screen.queryByText(/Service BC answers/)).not.toBeInTheDocument()
      expect(screen.queryByText('Victoria')).not.toBeInTheDocument()
    })

    it('falls back to the five Service BC lines and the hint when there is no office', () => {
      panel()
      const region = screen.getByRole('region', { name: 'General enquiries' })
      expect(
        within(region)
          .getAllByRole('term')
          .map((t) => t.textContent),
      ).toEqual([
        'Toll free (Canada and USA)',
        'Victoria',
        'Vancouver',
        'Outside Canada and USA',
        'Email',
      ])
      expect(within(region).getByText('1-800-663-7867')).toBeVisible()
      expect(within(region).getByRole('link', { name: 'ServiceBC@gov.bc.ca' })).toBeVisible()
      expect(
        screen.getByText(
          'Service BC answers these lines and can connect you to the right program.',
        ),
      ).toBeVisible()
    })
  })

  describe('media enquiries', () => {
    it('shows the numbers and the GCPE line, never an address', () => {
      panel({
        mediaEnquiries: officeContact({
          contactMethods: [
            { label: 'Telephone', value: '250-555-0121' },
            { label: 'Alternate', value: '250-555-0122' },
          ],
        }),
      })
      const region = screen.getByRole('region', { name: 'Media enquiries' })
      expect(within(region).getByText('250-555-0121')).toBeVisible()
      expect(within(region).getByText('250-555-0122')).toBeVisible()
      expect(within(region).queryByText('Mail')).not.toBeInTheDocument()
      expect(within(region).queryByText('1 Example Street')).not.toBeInTheDocument()
      expect(
        within(region).getByText(/Government Communications and Public Engagement/),
      ).toBeVisible()
    })

    it('shows only the GCPE line when there are no numbers', () => {
      panel()
      const region = screen.getByRole('region', { name: 'Media enquiries' })
      expect(within(region).queryByRole('term')).not.toBeInTheDocument()
      expect(
        within(region).getByText(/Government Communications and Public Engagement/),
      ).toBeVisible()
    })
  })

  describe('programs', () => {
    const urgent = ministryProgram({
      publicId: 'u1',
      name: 'Report child abuse or neglect',
      urgent: true,
      available24h: true,
      description: 'Call 9-1-1 if a child is in immediate danger.',
      contactMethods: [
        { label: 'Phone', value: '1-800-555-0101' },
        { label: 'From a cell phone', value: '*5555' },
      ],
    })

    it('shows an urgent program first, with its description, every labelled method and 24 hours', () => {
      panel({ programs: [urgent] })
      expect(headings()).toEqual(['General enquiries', 'Media enquiries'])
      expect(screen.getByText('Report child abuse or neglect (24 hours)')).toBeVisible()
      expect(screen.getByText('Call 9-1-1 if a child is in immediate danger.')).toBeVisible()
      expect(screen.getByText('From a cell phone')).toBeVisible()
      expect(screen.getByText('*5555')).toBeVisible()
      const text = document.body.textContent ?? ''
      expect(text.indexOf('Report child abuse')).toBeLessThan(text.indexOf('General enquiries'))
    })

    it('marks an urgent program with no 24-hour flag without the 24 hours', () => {
      panel({ programs: [{ ...urgent, available24h: false }] })
      expect(screen.getByText('Report child abuse or neglect')).toBeVisible()
      expect(screen.queryByText(/24 hours/)).not.toBeInTheDocument()
    })

    it('lists only non-urgent programs under Program contacts, marking a 24-hour one', () => {
      panel({
        programs: [
          urgent,
          ministryProgram({
            publicId: 'a',
            name: 'HealthLink BC',
            available24h: true,
            contactMethods: [
              { label: 'Phone', value: '8-1-1' },
              { label: 'Email', value: 'help@example.invalid' },
            ],
          }),
          ministryProgram({ publicId: 'b', name: 'Patient care quality' }),
        ],
      })
      expect(headings()).toEqual(['General enquiries', 'Program contacts', 'Media enquiries'])
      const region = screen.getByRole('region', { name: 'Program contacts' })
      expect(within(region).getByText('HealthLink BC (24 hours)')).toBeVisible()
      expect(within(region).getByText('Patient care quality')).toBeVisible()
      expect(within(region).queryByText(/Report child abuse/)).not.toBeInTheDocument()
      expect(within(region).getByRole('link', { name: 'help@example.invalid' })).toBeVisible()
    })

    it('has no Program contacts with only an urgent program, or none', () => {
      panel({ programs: [urgent] })
      expect(screen.queryByRole('region', { name: 'Program contacts' })).not.toBeInTheDocument()
    })
  })

  it('uses level 2 headings, so none nests under "Leadership and offices"', () => {
    panel({ programs: [ministryProgram()] })
    expect(screen.getAllByRole('heading').map((h) => h.tagName)).toEqual(['H2', 'H2', 'H2'])
  })
})
