import type { Request, Response, NextFunction } from 'express'
import type { NestMiddleware } from '@nestjs/common'
import { Injectable, Logger } from '@nestjs/common'

const isApiPath = (path: string) => /^\/api(\/|$)/.test(path.replace(/\/{2,}/g, '/').toLowerCase())

// ADR 0009 fails closed: no /api query string is logged, whatever the path variant, so search
// text stays out of the logs until the privacy impact assessment decides (GPD-22).
const loggedUrl = (originalUrl: string) => {
  const beforeQuery = originalUrl.split('?')[0] ?? originalUrl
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
      const hostedHttpLogFormat = `${method} ${loggedUrl(originalUrl)} ${statusCode} ${contentLength} - ${request.get(
        'user-agent',
      )}`
      this.logger.log(hostedHttpLogFormat)
    })
    next()
  }
}
