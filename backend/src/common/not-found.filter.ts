import { Catch, NotFoundException, type ExceptionFilter, type ArgumentsHost } from '@nestjs/common'
import type { Response } from 'express'

/**
 * Nest's default 404 body is `Cannot GET <url>`, which echoes the query string
 * (ADR 0009: error responses never echo input).
 */
@Catch(NotFoundException)
export class NotFoundFilter implements ExceptionFilter {
  catch(_exception: NotFoundException, host: ArgumentsHost): void {
    host.switchToHttp().getResponse<Response>().status(404).json({
      statusCode: 404,
      message: 'Not Found',
    })
  }
}
