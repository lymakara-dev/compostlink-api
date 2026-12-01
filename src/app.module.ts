import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database.module';
import { WasteDonationsModule } from './waste_donations/waste_donations.module';
import { PointHistorysModule } from './point_historys/point_historys.module';
import { PointsModule } from './points/points.module';
import { QrModule } from './qr/qr.module';
import { RewardsModule } from './rewards/rewards.module';
import { RedemptionsModule } from './redemptions/redemptions.module';
import { DropOffLocationsModule } from './drop_off_locations/drop_off_locations.module';
import * as Joi from 'joi';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        POSTGRES_HOST: Joi.string().required(),
        POSTGRES_PORT: Joi.number().required(),
        POSTGRES_USER: Joi.string().required(),
        POSTGRES_PASSWORD: Joi.string().required(),
        POSTGRES_DB: Joi.string().required(),
        PORT: Joi.number(),
        QR_TOKEN_SECRET: Joi.string().min(16).allow('').optional(),
      }),
    }),
    AuthModule,
    DatabaseModule,
    UsersModule,
    WasteDonationsModule,
    PointHistorysModule,
    PointsModule,
    QrModule,
    RewardsModule,
    RedemptionsModule,
    DropOffLocationsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
