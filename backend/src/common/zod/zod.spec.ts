import {
  BadRequestException,
  InternalServerErrorException,
  type CallHandler,
  type ExecutionContext,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { lastValueFrom, of } from 'rxjs'
import { programSearchQuerySchema, sessionUserSchema } from '@directory/shared'
import { ZodValidationPipe } from './zod-validation.pipe'
import { ZodResponse, ZodResponseInterceptor } from './zod-response.interceptor'

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(programSearchQuerySchema)

  it('returns the parsed value', () => {
    expect(pipe.transform({ q: '  tenancy ' })).toEqual({ q: 'tenancy', page: 1 })
  })

  it('throws a 400 listing each issue', () => {
    try {
      pipe.transform({ page: '0' })
      expect.unreachable()
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException)
      expect((error as BadRequestException).getResponse()).toMatchObject({
        message: [expect.stringMatching(/^page: /)],
      })
    }
  })
})

describe('ZodResponseInterceptor', () => {
  class Handlers {
    @ZodResponse(sessionUserSchema)
    withSchema() {}
    withoutSchema() {}
  }

  const interceptor = new ZodResponseInterceptor(new Reflector())
  const contextFor = (handler: keyof Handlers) =>
    ({
      getHandler: () => Handlers.prototype[handler],
      getClass: () => Handlers,
    }) as unknown as ExecutionContext
  const returning = (body: unknown): CallHandler => ({ handle: () => of(body) })

  it('strips fields the schema does not declare', async () => {
    const body = {
      userId: 'u',
      displayName: 'D',
      identityProvider: 'IDIR',
      roles: [],
      secret: 'leak',
    }
    await expect(
      lastValueFrom(interceptor.intercept(contextFor('withSchema'), returning(body))),
    ).resolves.toEqual({ userId: 'u', displayName: 'D', identityProvider: 'IDIR', roles: [] })
  })

  it('turns a contract mismatch into a 500', async () => {
    await expect(
      lastValueFrom(interceptor.intercept(contextFor('withSchema'), returning({ userId: 1 }))),
    ).rejects.toBeInstanceOf(InternalServerErrorException)
  })

  it('passes responses through untouched when no schema is declared', async () => {
    const body = { anything: true }
    await expect(
      lastValueFrom(interceptor.intercept(contextFor('withoutSchema'), returning(body))),
    ).resolves.toBe(body)
  })
})
