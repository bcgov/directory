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

  it('shows the minister and deputy lines', async () => {
    await renderWithRouter(
      <MinistryCard
        ministry={{
          publicId: '7e2c9a14-6d3b-4f85-b1a0-3c5e7d9f1a24',
          name: 'Forests',
          leader: { role: 'minister', name: 'Yarrow Imaginary', acting: false },
          deputy: { name: 'Tatum Sample', acting: false },
        }}
      />,
    )
    expect(screen.getByText('Minister: Yarrow Imaginary')).toBeVisible()
    expect(screen.getByText('Deputy: Tatum Sample')).toBeVisible()
  })

  it('shows the premier, and acting holders with the draft acting wording', async () => {
    await renderWithRouter(
      <MinistryCard
        ministry={{
          publicId: '7e2c9a14-6d3b-4f85-b1a0-3c5e7d9f1a24',
          name: 'Office of the Premier',
          leader: { role: 'premier', name: 'Pat Example', acting: true },
          deputy: { name: 'Tatum Sample', acting: true },
        }}
      />,
    )
    expect(screen.getByText('Acting premier: Pat Example')).toBeVisible()
    expect(screen.getByText('Acting deputy: Tatum Sample')).toBeVisible()
  })

  it('leaves out a line with nobody to name', async () => {
    await renderWithRouter(
      <MinistryCard
        ministry={{
          publicId: '7e2c9a14-6d3b-4f85-b1a0-3c5e7d9f1a24',
          name: 'Forests',
          leader: null,
          deputy: { name: 'Tatum Sample', acting: false },
        }}
      />,
    )
    expect(screen.queryByText(/Minister:|Premier:/)).not.toBeInTheDocument()
    expect(screen.getByText('Deputy: Tatum Sample')).toBeVisible()
  })

  it('leaves out the deputy line when there is no deputy', async () => {
    await renderWithRouter(
      <MinistryCard
        ministry={{
          publicId: '7e2c9a14-6d3b-4f85-b1a0-3c5e7d9f1a24',
          name: 'Forests',
          leader: { role: 'minister', name: 'Yarrow Imaginary', acting: false },
          deputy: null,
        }}
      />,
    )
    expect(screen.getByText('Minister: Yarrow Imaginary')).toBeVisible()
    expect(screen.queryByText(/Deputy/)).not.toBeInTheDocument()
  })

  it('renders a name and a link alone when it has no leadership data', async () => {
    await renderWithRouter(
      <MinistryCard
        ministry={{ publicId: '7e2c9a14-6d3b-4f85-b1a0-3c5e7d9f1a24', name: 'Forests' }}
      />,
    )
    expect(screen.getByRole('link', { name: 'Forests' })).toBeVisible()
    expect(screen.getByRole('article')).toHaveTextContent(/^Forests$/)
  })
})
