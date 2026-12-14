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
})
