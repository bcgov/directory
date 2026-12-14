import { Module } from '@nestjs/common'
import { MinistriesRepository } from './ministries.repository'

@Module({
  providers: [MinistriesRepository],
  exports: [MinistriesRepository],
})
export class MinistriesModule {}
