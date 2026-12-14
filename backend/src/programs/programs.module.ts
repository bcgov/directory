import { Module } from '@nestjs/common'
import { PrismaModule } from '../prisma.module'
import { ProgramsRepository } from './programs.repository'

@Module({
  imports: [PrismaModule],
  providers: [ProgramsRepository],
  exports: [ProgramsRepository],
})
export class ProgramsModule {}
