import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Redemption } from './entities/redemption.entity';
import { Reward } from 'src/rewards/entities/reward.entity';
import { PointsModule } from 'src/points/points.module';
import { QrModule } from 'src/qr/qr.module';

/** Shell created by the coordinator. The api-rewards lane fills in controller and service. */
@Module({
  imports: [
    TypeOrmModule.forFeature([Redemption, Reward]),
    PointsModule,
    QrModule,
  ],
  exports: [TypeOrmModule],
})
export class RedemptionsModule {}
