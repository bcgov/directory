import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { ProgramsModule } from '../programs/programs.module'
import { SearchController } from './search.controller'
import { SearchService } from './search.service'

@Module({
  imports: [AuthModule, ProgramsModule],
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}
