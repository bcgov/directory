import { NestFactory } from '@nestjs/core'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import { AppModule } from './app.module'
import { customLogger } from './common/logger.config'
import type { NestExpressApplication } from '@nestjs/platform-express'
import helmet from 'helmet'
import { VersioningType } from '@nestjs/common'
import { metricsMiddleware } from './middleware/prom'

/**
 *
 */
export async function bootstrap() {
  const app: NestExpressApplication = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: customLogger,
  })
  app.use(helmet())
  // The SPA calls the API through Caddy on the same origin, so no CORS.
  // Trust X-Forwarded-For hops from private addresses only (Caddy, the OpenShift
  // router), so request.ip is the browser's address: public limits are per
  // address (ADR 0022). A client can't spoof it: the router appends the real
  // peer, and Express reads from the right, stopping at the first public address.
  app.set('trust proxy', 'loopback, linklocal, uniquelocal')
  app.use(metricsMiddleware)
  app.enableShutdownHooks()
  app.setGlobalPrefix('api')
  app.enableVersioning({
    type: VersioningType.URI,
    prefix: 'v',
  })
  const config = new DocumentBuilder()
    .setTitle('B.C. government directory API')
    .setDescription('Public directory data, plus endpoints for signed-in users')
    .setVersion('1.0')
    .addBearerAuth()
    .build()

  const document = SwaggerModule.createDocument(app, config)
  SwaggerModule.setup('/api/docs', app, document)
  return app
}
