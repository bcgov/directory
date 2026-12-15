import { randomUUID } from 'node:crypto'
import type { Request, Response, NextFunction } from 'express'
import { Injectable, type NestMiddleware } from '@nestjs/common'

export const REQUEST_ID_HEADER = 'X-Request-Id'

type RequestWithId = Request & { requestId?: string }

/**
 * Gives every request a fresh id, returned in X-Request-Id and used in the log
 * line, the audit row and any refusal body, so all three can be matched
 * (ADR 0009). A client-sent X-Request-Id is ignored.
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(request: Request, response: Response, next: NextFunction): void {
    const id = randomUUID()
    ;(request as RequestWithId).requestId = id
    response.setHeader(REQUEST_ID_HEADER, id)
    next()
  }
}

export const requestIdOf = (request: Request): string | undefined =>
  (request as RequestWithId).requestId
