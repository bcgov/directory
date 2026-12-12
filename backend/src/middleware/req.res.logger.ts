import type { Request, Response, NextFunction } from 'express'
import type { NestMiddleware } from '@nestjs/common'
import { Injectable, Logger } from '@nestjs/common'

// Search text is kept out of the logs until the privacy impact assessment decides otherwise (GPD-22).
// The retired /programs path stays so a stale link's query string is still kept out on its 404.
const QUERY_STRING_HIDDEN_PREFIXES = ['/api/v1/search', '/api/v1/programs']

const loggedUrl = (originalUrl: string) => {
  const path = originalUrl.split('?')[0] ?? originalUrl
  // Express matches routes case-insensitively, so the prefix check must too.
  const lowerPath = path.toLowerCase()
  return QUERY_STRING_HIDDEN_PREFIXES.some((prefix) => lowerPath.startsWith(prefix))
    ? path
    : originalUrl
}

@Injectable()
export class HTTPLoggerMiddleware implements NestMiddleware {
  private logger = new Logger('HTTP')

  use(request: Request, response: Response, next: NextFunction): void {
    const { method, originalUrl } = request

    response.on('finish', () => {
      const { statusCode } = response
      const contentLength = response.get('content-length') || '-'
      const hostedHttpLogFormat = `${method} ${loggedUrl(originalUrl)} ${statusCode} ${contentLength} - ${request.get(
        'user-agent',
      )}`
      this.logger.log(hostedHttpLogFormat)
    })
    next()
  }
}
