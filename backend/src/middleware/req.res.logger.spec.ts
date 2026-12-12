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
  const logLine = (originalUrl: string) => {
    const request = {
      method: 'GET',
      originalUrl,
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
    return loggerSpy.mock.calls[0]![0]
  }

  it('should log the correct information', () => {
    expect(logLine('/test?x=1')).toBe(`GET /test?x=1 200 100 - Test User Agent`)
  })

  it('drops the query string for search', () => {
    const line = logLine('/api/v1/search?q=fire&type=program&page=2')
    expect(line).toBe(`GET /api/v1/search 200 100 - Test User Agent`)
    expect(line).not.toContain('q=')
  })

  it('drops it for the retired programs path, which now answers 404', () => {
    expect(logLine('/api/v1/programs?q=fire')).toBe(
      `GET /api/v1/programs 200 100 - Test User Agent`,
    )
  })

  it('drops it however the path is cased', () => {
    expect(logLine('/API/V1/Search?q=fire')).toBe(`GET /API/V1/Search 200 100 - Test User Agent`)
  })
})
