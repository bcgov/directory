import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { PrismaModule } from '../prisma.module'
import { ProgramsModule } from '../programs/programs.module'
import { MinistriesController } from './ministries.controller'
import { MinistriesRepository } from './ministries.repository'
import { MinistriesService } from './ministries.service'
import { MinistryPagesRepository } from './ministry-pages.repository'

@Module({
  imports: [AuthModule, PrismaModule, ProgramsModule],
  controllers: [MinistriesController],
  providers: [MinistriesService, MinistryPagesRepository, MinistriesRepository],
  exports: [MinistriesRepository],
})
export class MinistriesModule {}
