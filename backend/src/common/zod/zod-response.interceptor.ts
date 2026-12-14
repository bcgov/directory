import {
  Injectable,
  InternalServerErrorException,
  Logger,
  SetMetadata,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { ApiContractError, parseWithSchema, type z } from '@directory/shared'
import { map, type Observable } from 'rxjs'

const ZOD_RESPONSE_SCHEMA = 'zod:response-schema'

/**
 * Declares the shared schema a handler's response must satisfy. The response
 * is parsed before it is sent, so unknown fields are stripped and a handler
 * that drifts from the contract fails loudly here instead of in the browser.
 */
export const ZodResponse = (schema: z.ZodType) => SetMetadata(ZOD_RESPONSE_SCHEMA, schema)

@Injectable()
export class ZodResponseInterceptor implements NestInterceptor {
  private readonly logger = new Logger(ZodResponseInterceptor.name)

  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const schema = this.reflector.getAllAndOverride<z.ZodType | undefined>(ZOD_RESPONSE_SCHEMA, [
      context.getHandler(),
      context.getClass(),
    ])
    if (!schema) return next.handle()

    const route = `${context.getClass().name}.${context.getHandler().name}`
    return next.handle().pipe(
      map((body: unknown) => {
        try {
          return parseWithSchema(schema, body, route)
        } catch (error) {
          if (error instanceof ApiContractError) {
            // Field paths and Zod's messages only: ApiContractError never includes the values.
            const detail = error.message
            this.logger.error(`Response failed its schema check. ${detail}`)
            throw new InternalServerErrorException()
          }
          throw error
        }
      }),
    )
  }
}
