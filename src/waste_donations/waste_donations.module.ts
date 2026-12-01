import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import User from 'src/users/entities/user.entity';
import { PointsModule } from 'src/points/points.module';
import { QrModule } from 'src/qr/qr.module';
import { WasteDonationsController } from './waste_donations.controller';
import { WasteDonationsService } from './waste_donations.service';
import { WasteDonation } from './entities/waste_donation.entity';

@Module({
  imports: [TypeOrmModule.forFeature([WasteDonation, User]), PointsModule, QrModule],
  controllers: [WasteDonationsController],
  providers: [WasteDonationsService],
  exports: [WasteDonationsService, TypeOrmModule],
})
export class WasteDonationsModule {}
