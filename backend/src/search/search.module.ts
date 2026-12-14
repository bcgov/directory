import { Module } from '@nestjs/common'
import { MinistriesModule } from '../ministries/ministries.module'
import { PrismaModule } from '../prisma.module'
import { ProgramsModule } from '../programs/programs.module'
import { SearchController } from './search.controller'
import { SearchRepository } from './search.repository'
import { SearchService } from './search.service'

@Module({
  imports: [PrismaModule, ProgramsModule, MinistriesModule],
  controllers: [SearchController],
  providers: [SearchRepository, SearchService],
})
export class SearchModule {}
