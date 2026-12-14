import './load-env'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { bootstrap } from './app'
import { Logger } from '@nestjs/common'
const logger = new Logger('NestApplication')
bootstrap()
  .then(async (app: NestExpressApplication) => {
    await app.listen(Number(process.env.PORT) || 3000)
    const url = await app.getUrl()
    const uptime = process.uptime()
    logger.log(`Listening on ${url}`)
    logger.log(`Process start up took ${uptime} seconds`)
  })
  .catch((err: unknown) => {
    // Start-up failures happen before any request, so the message holds no request data.
    const reason = err instanceof Error ? `${err.name}: ${err.message}` : 'unknown error'
    logger.error(`Start-up failed: ${reason}`)
  })
