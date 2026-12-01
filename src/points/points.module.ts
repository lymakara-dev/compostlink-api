import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import User from 'src/users/entities/user.entity';
import { PointTransaction } from './entities/point-transaction.entity';
import { PointsLedgerService } from './points-ledger.service';

@Module({
  imports: [TypeOrmModule.forFeature([PointTransaction, User])],
  providers: [PointsLedgerService],
  exports: [PointsLedgerService, TypeOrmModule],
})
export class PointsModule {}
