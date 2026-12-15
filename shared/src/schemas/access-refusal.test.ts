import { accessRefusalSchema } from './access-refusal.js'

const requestId = '0b6f3c2e-8f1a-4d2b-9c3e-5a6b7c8d9e0f'

describe('accessRefusalSchema', () => {
  it('accepts a refusal', () => {
    expect(accessRefusalSchema.parse({ code: 'LIMIT_REACHED', requestId })).toEqual({
      code: 'LIMIT_REACHED',
      requestId,
    })
  })

  it('refuses an unknown code', () => {
    expect(accessRefusalSchema.safeParse({ code: 'SLOW_DOWN', requestId }).success).toBe(false)
  })

  it('refuses a body without a request id', () => {
    expect(accessRefusalSchema.safeParse({ code: 'REVOKED' }).success).toBe(false)
  })

  it('does not mistake a NestJS error body for a refusal', () => {
    expect(
      accessRefusalSchema.safeParse({ statusCode: 429, message: 'Too Many Requests' }).success,
    ).toBe(false)
  })
})
