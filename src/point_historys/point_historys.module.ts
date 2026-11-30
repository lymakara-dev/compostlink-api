import { Module } from '@nestjs/common';
import { PointHistorysService } from './point_historys.service';
import { PointHistorysController } from './point_historys.controller';
import { UsersModule } from 'src/users/users.module';
import { WasteDonationsModule } from 'src/waste_donations/waste_donations.module';

@Module({
  imports: [UsersModule, WasteDonationsModule],
  controllers: [PointHistorysController],
  providers: [PointHistorysService],
})
export class PointHistorysModule {}
