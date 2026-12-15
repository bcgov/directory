import { Test } from '@nestjs/testing'
import { HTTPLoggerMiddleware } from './req.res.logger'
import type { Request, Response } from 'express'
import { Logger } from '@nestjs/common'

describe('HTTPLoggerMiddleware', () => {
  let middleware: HTTPLoggerMiddleware

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [HTTPLoggerMiddleware, Logger],
    }).compile()

    middleware = module.get<HTTPLoggerMiddleware>(HTTPLoggerMiddleware)
  })
  const logLine = (originalUrl: string, requestId: string | null = 'rid') => {
    const request = {
      method: 'GET',
      originalUrl,
      requestId: requestId ?? undefined,
      get: () => 'Test User Agent',
    } as unknown as Request
    const response = {
      statusCode: 200,
      get: () => '100',
      on: (event: string, cb: () => void) => {
        if (event === 'finish') {
          cb()
        }
      },
    } as unknown as Response
    const loggerSpy = vi.spyOn(middleware['logger'], 'log')
    middleware.use(request, response, () => {})
    return loggerSpy.mock.calls[0]![0] as string
  }

  it('should log the correct information', () => {
    expect(logLine('/test?x=1')).toBe(`GET /test?x=1 200 100 - Test User Agent rid`)
  })

  it.each([
    ['an absolute-form target', 'http://x/api/v1/search?q=zzcanaryzz'],
    ['an absolute-form target with no host', 'http:///api/v1/search?q=zzcanaryzz'],
    ['an https target with no host', 'https:///api/v1/search?q=zzcanaryzz'],
    ['a no-host target for an unknown route', 'http:///api/v1/zz?q=zzcanaryzz'],
    ['a doubled slash', '/api/v1//search?q=zzcanaryzz'],
    ['a leading doubled slash', '//api/v1/search?q=zzcanaryzz'],
    ['a dot segment', '/api/v1/./search?q=zzcanaryzz'],
    ['an encoded segment', '/api/v1/%73earch?q=zzcanaryzz'],
    ['an encoded api segment', '/%61pi/v1/search?q=zzcanaryzz'],
    ['an unversioned path', '/api/search?q=zzcanaryzz'],
    ['another version', '/api/v2/search?q=zzcanaryzz'],
    ['mixed case', '/API/V1/Search?q=zzcanaryzz'],
    ['the retired programs path', '/api/v1/programs?q=zzcanaryzz'],
    ['the search path with other parameters', '/api/v1/search?q=zzcanaryzz&type=program&page=2'],
    ['a malformed escape', '/api/v1/%zz/search?q=zzcanaryzz'],
  ])('drops the query string for %s', (_name, url) => {
    const line = logLine(url)
    expect(line).not.toContain('zzcanaryzz')
    expect(line).not.toContain('q=')
  })

  it('logs the path of a search request', () => {
    expect(logLine('/api/v1/search?q=fire&type=program&page=2')).toBe(
      `GET /api/v1/search 200 100 - Test User Agent rid`,
    )
  })

  it('does not treat /apix as an api path', () => {
    expect(logLine('/apix?x=1')).toBe(`GET /apix?x=1 200 100 - Test User Agent rid`)
  })

  it('logs an absolute-form target without its query string', () => {
    expect(logLine('http://x/healthz?x=1')).toBe(
      `GET http://x/healthz 200 100 - Test User Agent rid`,
    )
  })

  it('keeps the query string outside /api', () => {
    expect(logLine('/healthz?x=1')).toBe(`GET /healthz?x=1 200 100 - Test User Agent rid`)
  })

  it('ends with the request id, or - when there is none', () => {
    expect(logLine('/api', null)).toBe(`GET /api 200 100 - Test User Agent -`)
  })
})
