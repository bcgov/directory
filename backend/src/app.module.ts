import type { MiddlewareConsumer } from '@nestjs/common'
import { Module, RequestMethod } from '@nestjs/common'
import { APP_INTERCEPTOR } from '@nestjs/core'
import { ConfigModule } from '@nestjs/config'
import { TerminusModule } from '@nestjs/terminus'
import { HTTPLoggerMiddleware } from './middleware/req.res.logger'
import { PrismaModule } from './prisma.module'
import { AppService } from './app.service'
import { AppController } from './app.controller'
import { MetricsController } from './metrics.controller'
import { HealthController } from './health.controller'
import { AuthModule } from './auth/auth.module'
import { MeModule } from './me/me.module'
import { ProgramsModule } from './programs/programs.module'
import { ZodResponseInterceptor } from './common/zod/zod-response.interceptor'

@Module({
  imports: [
    ConfigModule.forRoot({ ignoreEnvFile: true }),
    TerminusModule,
    PrismaModule,
    AuthModule,
    MeModule,
    ProgramsModule,
  ],
  controllers: [AppController, MetricsController, HealthController],
  providers: [AppService, { provide: APP_INTERCEPTOR, useClass: ZodResponseInterceptor }],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(HTTPLoggerMiddleware)
      .exclude(
        { path: 'metrics', method: RequestMethod.ALL },
        { path: 'health', method: RequestMethod.ALL },
      )
      .forRoutes('{*path}')
  }
}
