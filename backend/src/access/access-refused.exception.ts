import { HttpException, HttpStatus } from '@nestjs/common'
import type { AccessRefusal, AccessRefusalCode } from '@directory/shared'

const STATUS: Record<AccessRefusalCode, number> = {
  LIMIT_REACHED: HttpStatus.TOO_MANY_REQUESTS,
  CLIENT_LIMIT_REACHED: HttpStatus.TOO_MANY_REQUESTS,
  REVOKED: HttpStatus.FORBIDDEN,
  DIRECTORY_SUSPENDED: HttpStatus.SERVICE_UNAVAILABLE,
}

/** A refusal the frontend explains to the user. The body never states a limit. */
export class AccessRefusedException extends HttpException {
  constructor(
    readonly code: AccessRefusalCode,
    requestId: string,
  ) {
    super({ code, requestId } satisfies AccessRefusal, STATUS[code])
  }
}
