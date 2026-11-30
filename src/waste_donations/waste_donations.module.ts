import { Module } from '@nestjs/common';
import { WasteDonationsService } from './waste_donations.service';
import { WasteDonationsController } from './waste_donations.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WasteDonation } from './entities/waste_donation.entity';
import User from 'src/users/entities/user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([WasteDonation, User])],
  controllers: [WasteDonationsController],
  providers: [WasteDonationsService],
  exports: [WasteDonationsService, TypeOrmModule],
})
export class WasteDonationsModule {}
