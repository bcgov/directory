import { render, screen } from '@/test-utils'
import ContactValue from './ContactValue'

describe('ContactValue', () => {
  it('links an email address', () => {
    render(<ContactValue value="office@example.invalid" />)
    expect(screen.getByRole('link', { name: 'office@example.invalid' })).toHaveAttribute(
      'href',
      'mailto:office@example.invalid',
    )
  })

  it.each(['250-555-0110', '*5555', 'not an email@'])('shows %s as plain text', (value) => {
    render(<ContactValue value={value} />)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByText(value)).toBeVisible()
  })
})
