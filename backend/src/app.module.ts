import type { MiddlewareConsumer } from '@nestjs/common'
import { Module, RequestMethod } from '@nestjs/common'
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core'
import { ConfigModule } from '@nestjs/config'
import { TerminusModule } from '@nestjs/terminus'
import { HTTPLoggerMiddleware } from './middleware/req.res.logger'
import { RequestIdMiddleware } from './middleware/request-id'
import { PrismaModule } from './prisma.module'
import { AppService } from './app.service'
import { AppController } from './app.controller'
import { MetricsController } from './metrics.controller'
import { HealthController } from './health.controller'
import { AuthModule } from './auth/auth.module'
import { AccessModule } from './access/access.module'
import { AccessAuditInterceptor } from './access/access-audit.interceptor'
import { MeModule } from './me/me.module'
import { MinistriesModule } from './ministries/ministries.module'
import { SearchModule } from './search/search.module'
import { NotFoundFilter } from './common/not-found.filter'
import { ZodResponseInterceptor } from './common/zod/zod-response.interceptor'

@Module({
  imports: [
    ConfigModule.forRoot({ ignoreEnvFile: true }),
    TerminusModule,
    PrismaModule,
    AuthModule,
    AccessModule,
    MeModule,
    SearchModule,
    MinistriesModule,
  ],
  controllers: [AppController, MetricsController, HealthController],
  providers: [
    AppService,
    // First, so it is outermost: it audits signed-in requests, including
    // responses that then fail the schema check below.
    { provide: APP_INTERCEPTOR, useExisting: AccessAuditInterceptor },
    { provide: APP_INTERCEPTOR, useClass: ZodResponseInterceptor },
    { provide: APP_FILTER, useClass: NotFoundFilter },
  ],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    // Before the logger, which prints the id
    consumer.apply(RequestIdMiddleware).forRoutes('{*path}')
    consumer
      .apply(HTTPLoggerMiddleware)
      .exclude(
        { path: 'metrics', method: RequestMethod.ALL },
        { path: 'health', method: RequestMethod.ALL },
      )
      .forRoutes('{*path}')
  }
}
