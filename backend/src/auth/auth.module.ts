import { Module } from '@nestjs/common'
import { AUTH_CONFIG, loadAuthConfig } from './auth.config'
import { AuthGuard, OptionalAuthGuard } from './auth.guard'
import { TokenVerifierService } from './token-verifier.service'

@Module({
  providers: [
    { provide: AUTH_CONFIG, useFactory: () => loadAuthConfig() },
    TokenVerifierService,
    AuthGuard,
    OptionalAuthGuard,
  ],
  exports: [TokenVerifierService, AuthGuard, OptionalAuthGuard],
})
export class AuthModule {}
