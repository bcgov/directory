import type { Request, Response, NextFunction } from 'express'
import type { NestMiddleware } from '@nestjs/common'
import { Injectable, Logger } from '@nestjs/common'
import { requestIdOf } from './request-id'

const isApiPath = (path: string) => /^\/api(\/|$)/.test(path.replace(/\/{2,}/g, '/').toLowerCase())

// ADR 0009 fails closed: search text stays out of the logs until the privacy impact assessment
// decides (GPD-22). Drop the query of any /api path, of any target not in origin form, and of any URL that won't parse.
const loggedUrl = (originalUrl: string) => {
  const beforeQuery = originalUrl.split('?')[0] ?? originalUrl
  if (!originalUrl.startsWith('/')) return beforeQuery
  try {
    const parsedPath = new URL(originalUrl, 'http://localhost').pathname
    const underApi = [parsedPath, beforeQuery].some((path) => isApiPath(decodeURIComponent(path)))
    return underApi ? beforeQuery : originalUrl
  } catch {
    return beforeQuery
  }
}

@Injectable()
export class HTTPLoggerMiddleware implements NestMiddleware {
  private logger = new Logger('HTTP')

  use(request: Request, response: Response, next: NextFunction): void {
    const { method, originalUrl } = request

    response.on('finish', () => {
      const { statusCode } = response
      const contentLength = response.get('content-length') || '-'
      const userAgent = request.get('user-agent') ?? '-'
      const url = loggedUrl(originalUrl)
      const requestId = requestIdOf(request) ?? '-'
      this.logger.log(`${method} ${url} ${statusCode} ${contentLength} - ${userAgent} ${requestId}`)
    })
    next()
  }
}
