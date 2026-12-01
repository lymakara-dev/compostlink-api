import { Module } from '@nestjs/common';
import { UsersModule } from 'src/users/users.module';
import { PointsModule } from 'src/points/points.module';
import { WasteDonationsModule } from 'src/waste_donations/waste_donations.module';
import { PointHistorysController } from './point_historys.controller';
import { PointHistorysService } from './point_historys.service';

@Module({
  imports: [UsersModule, WasteDonationsModule, PointsModule],
  controllers: [PointHistorysController],
  providers: [PointHistorysService],
})
export class PointHistorysModule {}
