import { getProgramTopics, searchDirectory } from './directory'

describe('directory service', () => {
  it('serves program topics that satisfy the shared schema', async () => {
    const topics = await getProgramTopics()
    expect(topics.length).toBeGreaterThan(0)
    // Defaults from the schema are applied.
    expect(topics[0]!.programs[0]!.urgent).toBe(false)
  })

  it('finds programs by name, description or topic, ignoring case', async () => {
    expect((await searchDirectory('TENANCY')).programs.map((p) => p.name)).toEqual([
      'Residential Tenancy Branch',
    ])
    expect((await searchDirectory('student loans')).programs.map((p) => p.name)).toEqual([
      'StudentAid BC',
    ])
  })

  it('returns the trimmed query and no programs when nothing matches', async () => {
    await expect(searchDirectory('  zzzz  ')).resolves.toEqual({ query: 'zzzz', programs: [] })
  })
})
