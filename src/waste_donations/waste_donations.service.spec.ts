import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PointTransactionType } from 'src/points/entities/point-transaction.entity';
import { PointsLedgerService } from 'src/points/points-ledger.service';
import { QrTokenService } from 'src/qr/qr-token.service';
import User from 'src/users/entities/user.entity';
import { Roles } from 'src/users/enum/roles.enum';
import { WasteDonation } from './entities/waste_donation.entity';
import { DonationStatus } from './enums/donation-status.enum';
import {
  MAX_PENDING_PER_DONOR,
  parseDonationStatus,
  WasteDonationsService,
} from './waste_donations.service';

const donor = { id: 1, role: Roles.User, name: 'Dara', email: 'd@x.io' };
const facility = { id: 2, role: Roles.Facility, name: 'Hub', email: 'h@x.io' };
const admin = { id: 3, role: Roles.Admin, name: 'Root', email: 'a@x.io' };

const row = (overrides: Partial<WasteDonation> = {}): WasteDonation =>
  ({
    id: 10,
    wasteType: 'Food Waste',
    weight: 250,
    scheduleTime: null,
    status: DonationStatus.Pending,
    pointsAwarded: 0,
    donatedAt: new Date('2026-01-01T00:00:00Z'),
    completedAt: null,
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    user: { id: 1, name: 'Dara', password: 'HASH' },
    facility: { id: 2, name: 'Hub', password: 'HASH' },
    ...overrides,
  }) as unknown as WasteDonation;

function setup(stored: WasteDonation | null = row()) {
  const manager = {
    findOne: jest.fn(async (entity: any, opts: any) => {
      if (entity === User) {
        const id = opts.where.id;
        if (id === 1) return { id: 1, name: 'Dara', role: Roles.User };
        if (id === 2) return { id: 2, name: 'Hub', role: Roles.Facility };
        return null;
      }
      return stored;
    }),
    count: jest.fn().mockResolvedValue(0),
    create: jest.fn((_e, data) => ({ ...data })),
    save: jest.fn(async (_e, data) => ({ id: 10, ...data })),
    update: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
  };
  const repo = {
    findOne: jest.fn().mockResolvedValue(stored),
    findAndCount: jest.fn().mockResolvedValue([stored ? [stored] : [], 1]),
    find: jest.fn().mockResolvedValue(stored ? [stored] : []),
    count: jest.fn().mockResolvedValue(1),
    sum: jest.fn().mockResolvedValue(250),
  };
  const dataSource = {
    transaction: jest.fn(async (cb: any) => cb(manager)),
  };
  const ledger = { apply: jest.fn().mockResolvedValue({}) };
  const qr = new QrTokenService({
    get: (k: string) => (k === 'JWT_SECRET' ? 'unit-test-secret-123456' : undefined),
  } as unknown as ConfigService);
  const service = new WasteDonationsService(
    repo as any,
    dataSource as any,
    ledger as unknown as PointsLedgerService,
    qr,
  );
  return { service, manager, repo, dataSource, ledger, qr };
}

describe('WasteDonationsService', () => {
  describe('create', () => {
    it('creates a Pending donation with 0 points and an estimate', async () => {
      const { service, manager, ledger } = setup();
      const result = await service.create(donor, {
        facilityId: 2,
        wasteType: 'Food Waste' as any,
        weight: 255,
      });
      expect(manager.save).toHaveBeenCalledWith(
        WasteDonation,
        expect.objectContaining({
          status: DonationStatus.Pending,
          pointsAwarded: 0,
          user: { id: 1 },
          facility: { id: 2 },
        }),
      );
      expect(result.estimatedPoints).toBe(25);
      expect(ledger.apply).not.toHaveBeenCalled();
    });

    it('never leaks a password', async () => {
      const { service } = setup();
      const result = await service.create(donor, {
        facilityId: 2,
        wasteType: 'Food Waste' as any,
        weight: 100,
      });
      expect(JSON.stringify(result)).not.toMatch(/password|HASH/i);
    });

    it('rejects a schedule time in the past', async () => {
      const { service } = setup();
      await expect(
        service.create(donor, {
          facilityId: 2,
          wasteType: 'Food Waste' as any,
          weight: 100,
          scheduleTime: '2020-01-01T00:00:00Z',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('returns 409 at the pending cap', async () => {
      const { service, manager } = setup();
      manager.count.mockResolvedValue(MAX_PENDING_PER_DONOR);
      await expect(
        service.create(donor, {
          facilityId: 2,
          wasteType: 'Food Waste' as any,
          weight: 100,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('returns 404 when the facility is not a Facility', async () => {
      const { service } = setup();
      await expect(
        service.create(donor, {
          facilityId: 99,
          wasteType: 'Food Waste' as any,
          weight: 100,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('record', () => {
    it('credits the scanned donor through the ledger', async () => {
      const { service, qr, ledger, manager } = setup();
      const { token } = qr.issue('donor', 1);
      const result = await service.record(facility, {
        qrToken: token,
        wasteType: 'Vegetable Scraps' as any,
        weight: 1234.5,
      });
      expect(result.pointsAwarded).toBe(123);
      expect(result.donor).toEqual({ id: 1, name: 'Dara' });
      expect(manager.save).toHaveBeenCalledWith(
        WasteDonation,
        expect.objectContaining({
          status: DonationStatus.Completed,
          pointsAwarded: 123,
          facility: { id: 2 },
          user: { id: 1 },
        }),
      );
      expect(ledger.apply).toHaveBeenCalledWith(
        manager,
        expect.objectContaining({
          userId: 1,
          amount: 123,
          type: PointTransactionType.EarnDonation,
          donationId: 10,
        }),
      );
    });

    it('writes no ledger row below 10 g', async () => {
      const { service, qr, ledger } = setup();
      const { token } = qr.issue('donor', 1);
      const result = await service.record(facility, {
        qrToken: token,
        wasteType: 'Food Waste' as any,
        weight: 9,
      });
      expect(result.pointsAwarded).toBe(0);
      expect(ledger.apply).not.toHaveBeenCalled();
    });

    it('rejects a redemption token and a forged token with 400', async () => {
      const { service, qr, dataSource } = setup();
      const wrongType = qr.issue('redemption', 1).token;
      for (const qrToken of [wrongType, 'garbage', 'a~b']) {
        await expect(
          service.record(facility, {
            qrToken,
            wasteType: 'Food Waste' as any,
            weight: 50,
          }),
        ).rejects.toThrow(BadRequestException);
      }
      expect(dataSource.transaction).not.toHaveBeenCalled();
    });

    it('404 when the token subject is not a donor', async () => {
      const { service, qr } = setup();
      const { token } = qr.issue('donor', 77);
      await expect(
        service.record(facility, {
          qrToken: token,
          wasteType: 'Food Waste' as any,
          weight: 50,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('complete', () => {
    it('completes, recomputes points from the final weight and credits', async () => {
      const { service, manager, ledger } = setup();
      await service.complete(facility, 10, { weight: 505 });
      expect(manager.findOne).toHaveBeenCalledWith(
        WasteDonation,
        expect.objectContaining({ lock: { mode: 'pessimistic_write' } }),
      );
      expect(manager.update).toHaveBeenCalledWith(
        WasteDonation,
        10,
        expect.objectContaining({
          status: DonationStatus.Completed,
          weight: 505,
          pointsAwarded: 50,
        }),
      );
      expect(ledger.apply).toHaveBeenCalledWith(
        manager,
        expect.objectContaining({ userId: 1, amount: 50, donationId: 10 }),
      );
    });

    it('keeps the requested weight when none is given', async () => {
      const { service, manager } = setup();
      await service.complete(facility, 10, {});
      expect(manager.update).toHaveBeenCalledWith(
        WasteDonation,
        10,
        expect.objectContaining({ weight: 250, pointsAwarded: 25 }),
      );
    });

    it('403 for a different facility, no points moved', async () => {
      const { service, ledger } = setup();
      await expect(
        service.complete({ ...facility, id: 55 }, 10, {}),
      ).rejects.toThrow(ForbiddenException);
      expect(ledger.apply).not.toHaveBeenCalled();
    });

    it('409 when already completed or canceled', async () => {
      for (const status of [DonationStatus.Completed, DonationStatus.Canceled]) {
        const { service, ledger } = setup(row({ status }));
        await expect(service.complete(facility, 10, {})).rejects.toThrow(
          ConflictException,
        );
        expect(ledger.apply).not.toHaveBeenCalled();
      }
    });

    it('404 when missing', async () => {
      const { service } = setup(null);
      await expect(service.complete(facility, 10, {})).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('cancel', () => {
    it('lets the donor and the facility cancel a Pending donation', async () => {
      for (const caller of [donor, facility]) {
        const { service, manager, ledger } = setup();
        await service.cancel(caller, 10);
        expect(manager.update).toHaveBeenCalledWith(WasteDonation, 10, {
          status: DonationStatus.Canceled,
        });
        expect(ledger.apply).not.toHaveBeenCalled();
      }
    });

    it('403 for a stranger, 409 when not Pending', async () => {
      const a = setup();
      await expect(a.service.cancel({ ...donor, id: 9 }, 10)).rejects.toThrow(
        ForbiddenException,
      );
      const b = setup(row({ status: DonationStatus.Completed }));
      await expect(b.service.cancel(donor, 10)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('update', () => {
    it('updates only the picked fields of an owned Pending donation', async () => {
      const { service, manager } = setup();
      await service.update(donor, 10, { weight: 400 });
      expect(manager.update).toHaveBeenCalledWith(WasteDonation, 10, {
        weight: 400,
      });
    });

    it('403 for non-owner, 409 when not Pending, 400 for past schedule', async () => {
      await expect(
        setup().service.update({ ...donor, id: 9 }, 10, { weight: 5 }),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        setup(row({ status: DonationStatus.Completed })).service.update(
          donor,
          10,
          { weight: 5 },
        ),
      ).rejects.toThrow(ConflictException);
      await expect(
        setup().service.update(donor, 10, {
          scheduleTime: '2020-01-01T00:00:00Z',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('deletes a Pending donation and refuses a Completed one', async () => {
      const a = setup();
      await a.service.remove(10);
      expect(a.manager.delete).toHaveBeenCalledWith(WasteDonation, 10);

      const b = setup(row({ status: DonationStatus.Completed }));
      await expect(b.service.remove(10)).rejects.toThrow(ConflictException);
      expect(b.manager.delete).not.toHaveBeenCalled();
    });
  });

  describe('reads', () => {
    it('findOne allows donor, facility and admin, rejects others', async () => {
      const { service } = setup();
      for (const caller of [donor, facility, admin]) {
        await expect(service.findOne(caller, 10)).resolves.toMatchObject({
          id: 10,
          donorId: 1,
          facilityId: 2,
          donorName: 'Dara',
          facilityName: 'Hub',
        });
      }
      await expect(
        service.findOne({ ...donor, id: 9 }, 10),
      ).rejects.toThrow(ForbiddenException);
    });

    it('DTO has no password and uses numeric weight and ISO dates', async () => {
      const { service } = setup();
      const dto = await service.findOne(donor, 10);
      expect(JSON.stringify(dto)).not.toMatch(/password|HASH/i);
      expect(dto.weight).toBe(250);
      expect(dto.donatedAt).toBe('2026-01-01T00:00:00.000Z');
      expect(dto.completedAt).toBeNull();
    });

    it('summaries: self or admin only', async () => {
      const { service } = setup();
      await expect(service.summaryForDonor(donor, 1)).resolves.toMatchObject({
        donationCount: 1,
        totalWeight: 250,
        pendingCount: 1,
      });
      await expect(service.summaryForDonor(admin, 1)).resolves.toBeDefined();
      await expect(service.summaryForDonor(donor, 5)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(service.summaryForFacility(facility, 2)).resolves.toBeDefined();
      await expect(service.summaryForFacility(facility, 5)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('summaryForDonor of a facility id returns an empty summary', async () => {
      const { service, repo } = setup(null);
      repo.count.mockResolvedValue(0);
      repo.sum.mockResolvedValue(null);
      await expect(service.summaryForDonor(facility, 2)).resolves.toEqual({
        donationCount: 0,
        totalWeight: 0,
        pendingCount: 0,
        donations: [],
      });
    });

    it('findIncoming defaults to Pending and scopes to the facility', async () => {
      const { service, repo } = setup();
      await service.findIncoming(facility, undefined, { limit: 20, offset: 0 });
      expect(repo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { facility: { id: 2 }, status: DonationStatus.Pending },
        }),
      );
    });

    it('findMine scopes to the caller', async () => {
      const { service, repo } = setup();
      await service.findMine(donor, DonationStatus.Completed, {
        limit: 5,
        offset: 10,
      });
      expect(repo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user: { id: 1 }, status: DonationStatus.Completed },
          take: 5,
          skip: 10,
        }),
      );
    });
  });

  describe('parseDonationStatus', () => {
    it('accepts known values and rejects unknown ones', () => {
      expect(parseDonationStatus(undefined)).toBeUndefined();
      expect(parseDonationStatus('Completed')).toBe(DonationStatus.Completed);
      expect(() => parseDonationStatus('Bogus')).toThrow(BadRequestException);
    });
  });
});
