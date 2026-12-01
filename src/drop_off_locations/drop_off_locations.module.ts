import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import User from 'src/users/entities/user.entity';
import { DropOffLocation } from './entities/drop-off-location.entity';
import { DropOffLocationsController } from './drop_off_locations.controller';
import { DropOffLocationsService } from './drop_off_locations.service';

@Module({
  imports: [TypeOrmModule.forFeature([DropOffLocation, User])],
  controllers: [DropOffLocationsController],
  providers: [DropOffLocationsService],
  exports: [TypeOrmModule],
})
export class DropOffLocationsModule {}
