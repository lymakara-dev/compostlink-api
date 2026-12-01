import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Reward } from './entities/reward.entity';
import { Redemption } from 'src/redemptions/entities/redemption.entity';
import { RewardsController } from './rewards.controller';
import { RewardsService } from './rewards.service';

@Module({
  imports: [TypeOrmModule.forFeature([Reward, Redemption])],
  controllers: [RewardsController],
  providers: [RewardsService],
  exports: [TypeOrmModule],
})
export class RewardsModule {}
