import { ministry } from '@/test/programs'
import { render, screen } from '@/test-utils'
import MinistryCard from './MinistryCard'

describe('MinistryCard', () => {
  it('names the card after the ministry', () => {
    render(<MinistryCard ministry={ministry({ name: 'Ministry of Forests' })} />)
    expect(screen.getByRole('article', { name: 'Ministry of Forests' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Ministry of Forests' })).toBeVisible()
  })

  it('has no link', () => {
    render(<MinistryCard ministry={ministry()} />)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('shows the minister and the deputy', () => {
    render(
      <MinistryCard
        ministry={ministry({
          leader: { role: 'minister', name: 'Yarrow Imaginary', acting: false },
          deputy: { name: 'Tatum Sample', acting: false },
        })}
      />,
    )
    expect(screen.getByText('Minister: Yarrow Imaginary')).toBeVisible()
    expect(screen.getByText('Deputy: Tatum Sample')).toBeVisible()
  })

  it('shows the premier on the Office of the Premier card', () => {
    render(
      <MinistryCard
        ministry={ministry({ leader: { role: 'premier', name: 'Pat Example', acting: false } })}
      />,
    )
    expect(screen.getByText('Premier: Pat Example')).toBeVisible()
    expect(screen.queryByText(/Minister:/)).not.toBeInTheDocument()
  })

  it('marks an acting minister, premier and deputy', () => {
    const { unmount } = render(
      <MinistryCard
        ministry={ministry({
          leader: { role: 'minister', name: 'Yarrow Imaginary', acting: true },
          deputy: { name: 'Tatum Sample', acting: true },
        })}
      />,
    )
    expect(screen.getByText('Acting minister: Yarrow Imaginary')).toBeVisible()
    expect(screen.getByText('Acting deputy: Tatum Sample')).toBeVisible()
    unmount()
    render(
      <MinistryCard
        ministry={ministry({ leader: { role: 'premier', name: 'Pat Example', acting: true } })}
      />,
    )
    expect(screen.getByText('Acting premier: Pat Example')).toBeVisible()
  })

  it('omits the line of a vacant position', () => {
    render(
      <MinistryCard
        ministry={ministry({ deputy: { name: 'Tatum Sample', acting: false }, leader: null })}
      />,
    )
    expect(screen.getByText('Deputy: Tatum Sample')).toBeVisible()
    expect(screen.queryByText(/Minister|Premier/)).not.toBeInTheDocument()
  })

  it('shows only the heading when nobody holds either position', () => {
    render(<MinistryCard ministry={ministry({ name: 'Ministry of Forests' })} />)
    const card = screen.getByRole('article', { name: 'Ministry of Forests' })
    expect(card.children).toHaveLength(1)
    expect(card).toHaveTextContent(/^Ministry of Forests$/)
  })
})
