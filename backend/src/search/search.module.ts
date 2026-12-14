import { Module } from '@nestjs/common'
import { ProgramsModule } from '../programs/programs.module'
import { SearchController } from './search.controller'
import { SearchService } from './search.service'

@Module({
  imports: [ProgramsModule],
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}
