import { Module } from '@nestjs/common'
import { PrismaModule } from '../prisma.module'
import { ACCESS_CONFIG, loadAccessConfig } from './access.config'
import { AccessAuditInterceptor } from './access-audit.interceptor'
import { AccessAuditRepository } from './access-audit.repository'
import { PUBLIC_SESSION_KEYS, loadPublicSessionKeys } from './public-session'

/**
 * Request audit and lookup limits, for signed-in (ADR 0021) and public
 * (ADR 0022) users. AppModule registers AccessAuditInterceptor as the first
 * global interceptor.
 */
@Module({
  imports: [PrismaModule],
  providers: [
    { provide: ACCESS_CONFIG, useFactory: () => loadAccessConfig() },
    { provide: PUBLIC_SESSION_KEYS, useFactory: () => loadPublicSessionKeys() },
    AccessAuditRepository,
    AccessAuditInterceptor,
  ],
  exports: [ACCESS_CONFIG, PUBLIC_SESSION_KEYS, AccessAuditRepository, AccessAuditInterceptor],
})
export class AccessModule {}
