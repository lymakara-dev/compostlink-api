import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DropOffLocation } from './entities/drop-off-location.entity';

/** Shell created by the coordinator. The api-rewards lane fills in controller and service. */
@Module({
  imports: [TypeOrmModule.forFeature([DropOffLocation])],
  exports: [TypeOrmModule],
})
export class DropOffLocationsModule {}
