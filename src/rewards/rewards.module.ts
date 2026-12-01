import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Reward } from './entities/reward.entity';

/** Shell created by the coordinator. The api-rewards lane fills in controller and service. */
@Module({
  imports: [TypeOrmModule.forFeature([Reward])],
  exports: [TypeOrmModule],
})
export class RewardsModule {}
