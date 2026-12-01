import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import User from 'src/users/entities/user.entity';
import { Redemption } from 'src/redemptions/entities/redemption.entity';
import { QrController } from './qr.controller';
import { QrTokenService } from './qr-token.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, Redemption])],
  controllers: [QrController],
  providers: [QrTokenService],
  exports: [QrTokenService],
})
export class QrModule {}
