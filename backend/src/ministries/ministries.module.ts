import { Module } from '@nestjs/common'
import { PrismaModule } from '../prisma.module'
import { MinistriesRepository } from './ministries.repository'

@Module({
  imports: [PrismaModule],
  providers: [MinistriesRepository],
  exports: [MinistriesRepository],
})
export class MinistriesModule {}
