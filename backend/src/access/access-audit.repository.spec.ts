import type { PrismaService } from '../prisma.service'
import { AccessAuditRepository } from './access-audit.repository'

const rows = [
  { code: 'PROFILE_VIEW', countsAsLookup: true, countsAsPublicLookup: false },
  { code: 'SEARCH', countsAsLookup: false, countsAsPublicLookup: true },
]

const setup = () => {
  const findMany = vi.fn()
  const prisma = { auditAction: { findMany } } as unknown as PrismaService
  return { findMany, repository: new AccessAuditRepository(prisma) }
}

const flags = async (repository: AccessAuditRepository) => [
  await repository.countsAsLookup('PROFILE_VIEW', 'signed-in'),
  await repository.countsAsLookup('PROFILE_VIEW', 'public'),
  await repository.countsAsLookup('SEARCH', 'signed-in'),
  await repository.countsAsLookup('SEARCH', 'public'),
]

describe('AccessAuditRepository.countsAsLookup', () => {
  it('answers each audience from one query shared by concurrent and later callers', async () => {
    const { findMany, repository } = setup()
    findMany.mockResolvedValue(rows)
    const concurrent = await Promise.all([
      repository.countsAsLookup('PROFILE_VIEW', 'signed-in'),
      repository.countsAsLookup('PROFILE_VIEW', 'public'),
    ])
    expect(concurrent).toEqual([true, false])
    expect(await flags(repository)).toEqual([true, false, false, true])
    expect(findMany).toHaveBeenCalledOnce()
  })

  it('shares a failed load among concurrent callers, then loads again', async () => {
    const { findMany, repository } = setup()
    findMany.mockRejectedValueOnce(new Error('db down')).mockResolvedValue(rows)
    const concurrent = await Promise.allSettled([
      repository.countsAsLookup('PROFILE_VIEW', 'signed-in'),
      repository.countsAsLookup('SEARCH', 'public'),
    ])
    expect(concurrent.map((result) => result.status)).toEqual(['rejected', 'rejected'])
    expect(findMany).toHaveBeenCalledOnce()
    expect(await flags(repository)).toEqual([true, false, false, true])
    expect(findMany).toHaveBeenCalledTimes(2)
  })

  it('recovers the same way when the query throws synchronously', async () => {
    const { findMany, repository } = setup()
    findMany
      .mockImplementationOnce(() => {
        throw new Error('client not ready')
      })
      .mockResolvedValue(rows)
    await expect(repository.countsAsLookup('SEARCH', 'public')).rejects.toThrow('client not ready')
    expect(await flags(repository)).toEqual([true, false, false, true])
    expect(findMany).toHaveBeenCalledTimes(2)
  })

  it('throws for an action the table does not have', async () => {
    const { findMany, repository } = setup()
    findMany.mockResolvedValue(rows)
    await expect(repository.countsAsLookup('ME', 'signed-in')).rejects.toThrow(
      'Audit action ME is not in audit_action.',
    )
  })
})
