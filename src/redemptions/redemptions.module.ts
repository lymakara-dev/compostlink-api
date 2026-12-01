import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Redemption } from './entities/redemption.entity';
import { Reward } from 'src/rewards/entities/reward.entity';
import { PointsModule } from 'src/points/points.module';
import { QrModule } from 'src/qr/qr.module';
import { RedemptionsController } from './redemptions.controller';
import { RedemptionsService } from './redemptions.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Redemption, Reward]),
    PointsModule,
    QrModule,
  ],
  controllers: [RedemptionsController],
  providers: [RedemptionsService],
  exports: [TypeOrmModule, RedemptionsService],
})
export class RedemptionsModule {}
