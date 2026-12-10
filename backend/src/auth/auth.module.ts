import { Module } from '@nestjs/common'
import { AUTH_CONFIG, loadAuthConfig } from './auth.config'
import { AuthGuard } from './auth.guard'
import { TokenVerifierService } from './token-verifier.service'

@Module({
  providers: [
    { provide: AUTH_CONFIG, useFactory: () => loadAuthConfig() },
    TokenVerifierService,
    AuthGuard,
  ],
  exports: [TokenVerifierService, AuthGuard],
})
export class AuthModule {}
