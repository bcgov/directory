import { ministry } from '@/test/programs'
import { renderWithRouter } from '@/test/router'
import { screen } from '@/test-utils'
import MinistryCard from './MinistryCard'

describe('MinistryCard', () => {
  it('names the card after the ministry', async () => {
    await renderWithRouter(<MinistryCard ministry={ministry({ name: 'Ministry of Forests' })} />)
    expect(screen.getByRole('article', { name: 'Ministry of Forests' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Ministry of Forests' })).toBeVisible()
  })

  it('links to the ministry page', async () => {
    await renderWithRouter(
      <MinistryCard
        ministry={ministry({ publicId: '7e2c9a14-6d3b-4f85-b1a0-3c5e7d9f1a24', name: 'Forests' })}
      />,
    )
    expect(screen.getByRole('link', { name: 'Forests' })).toHaveAttribute(
      'href',
      '/browse-ministries/7e2c9a14-6d3b-4f85-b1a0-3c5e7d9f1a24',
    )
  })

  it('shows the minister and the deputy', async () => {
    await renderWithRouter(<MinistryCard ministry={ministry()} />)
    expect(screen.getByText('Minister: Yarrow Imaginary')).toBeVisible()
    expect(screen.getByText('Deputy: Tatum Sample')).toBeVisible()
  })

  it('shows the premier on the Office of the Premier card', async () => {
    await renderWithRouter(
      <MinistryCard
        ministry={ministry({ leader: { role: 'premier', name: 'Pat Example', acting: false } })}
      />,
    )
    expect(screen.getByText('Premier: Pat Example')).toBeVisible()
    expect(screen.queryByText(/Minister:/)).not.toBeInTheDocument()
  })

  it('marks an acting minister and deputy', async () => {
    await renderWithRouter(
      <MinistryCard
        ministry={ministry({
          leader: { role: 'minister', name: 'Yarrow Imaginary', acting: true },
          deputy: { name: 'Tatum Sample', acting: true },
        })}
      />,
    )
    expect(screen.getByText('Acting minister: Yarrow Imaginary')).toBeVisible()
    expect(screen.getByText('Acting deputy: Tatum Sample')).toBeVisible()
  })

  it('marks an acting premier', async () => {
    await renderWithRouter(
      <MinistryCard
        ministry={ministry({ leader: { role: 'premier', name: 'Pat Example', acting: true } })}
      />,
    )
    expect(screen.getByText('Acting premier: Pat Example')).toBeVisible()
  })

  it('omits the line of a vacant leader', async () => {
    await renderWithRouter(
      <MinistryCard
        ministry={ministry({ deputy: { name: 'Tatum Sample', acting: false }, leader: null })}
      />,
    )
    expect(screen.getByText('Deputy: Tatum Sample')).toBeVisible()
    expect(screen.queryByText(/Minister|Premier/)).not.toBeInTheDocument()
  })

  it('omits the line of a vacant deputy', async () => {
    await renderWithRouter(<MinistryCard ministry={ministry({ deputy: null })} />)
    expect(screen.getByText('Minister: Yarrow Imaginary')).toBeVisible()
    expect(screen.queryByText(/Deputy/)).not.toBeInTheDocument()
  })

  it('shows only the heading when nobody holds either position', async () => {
    await renderWithRouter(
      <MinistryCard
        ministry={ministry({ name: 'Ministry of Forests', leader: null, deputy: null })}
      />,
    )
    const card = screen.getByRole('article', { name: 'Ministry of Forests' })
    expect(card.children).toHaveLength(1)
    expect(card).toHaveTextContent(/^Ministry of Forests$/)
  })
})
