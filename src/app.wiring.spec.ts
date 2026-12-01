import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AuthModule } from './auth/auth.module';
import { DropOffLocationsModule } from './drop_off_locations/drop_off_locations.module';
import { DropOffLocationsService } from './drop_off_locations/drop_off_locations.service';
import { PointHistorysModule } from './point_historys/point_historys.module';
import { PointsLedgerService } from './points/points-ledger.service';
import { PointsModule } from './points/points.module';
import { QrModule } from './qr/qr.module';
import { QrTokenService } from './qr/qr-token.service';
import { RedemptionsModule } from './redemptions/redemptions.module';
import { RedemptionsService } from './redemptions/redemptions.service';
import { RewardsModule } from './rewards/rewards.module';
import { RewardsService } from './rewards/rewards.service';
import { UsersModule } from './users/users.module';
import { WasteDonationsModule } from './waste_donations/waste_donations.module';
import { WasteDonationsService } from './waste_donations/waste_donations.service';

/**
 * Stand-in for TypeOrmModule.forRoot so the real feature modules can be wired
 * without a database. It checks Nest dependency injection only, not queries.
 */
const fakeDataSource = {
  options: { type: 'postgres' },
  entityMetadatas: [],
  getRepository: () => ({}),
  getMetadata: () => ({}),
  hasMetadata: () => true,
  transaction: jest.fn(),
};

@Global()
@Module({ providers: [{ provide: DataSource, useValue: fakeDataSource }], exports: [DataSource] })
class FakeDatabaseModule {}

describe('Module wiring (no database)', () => {
  beforeAll(() => {
    // The existing JwtStragety reads process.env directly, not ConfigService.
    process.env.JWT_SECRET = 'wiring-test-secret-123456';
  });

  it('resolves every provider in the feature modules', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'wiring-test-secret-123456' })],
        }),
        FakeDatabaseModule,
        AuthModule,
        UsersModule,
        PointsModule,
        QrModule,
        WasteDonationsModule,
        PointHistorysModule,
        RewardsModule,
        RedemptionsModule,
        DropOffLocationsModule,
      ],
    }).compile();

    for (const token of [
      PointsLedgerService,
      QrTokenService,
      WasteDonationsService,
      RewardsService,
      RedemptionsService,
      DropOffLocationsService,
    ]) {
      expect(moduleRef.get(token, { strict: false })).toBeDefined();
    }
    await moduleRef.close();
  });
});
