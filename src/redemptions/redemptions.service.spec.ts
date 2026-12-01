import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { PointTransactionType } from 'src/points/entities/point-transaction.entity';
import { Reward, RewardStatus } from 'src/rewards/entities/reward.entity';
import { Roles } from 'src/users/enum/roles.enum';
import { Redemption, RedemptionStatus } from './entities/redemption.entity';
import { RedemptionsService, toRedemptionDto } from './redemptions.service';

const user = { id: 5, role: Roles.User, name: 'Dara', email: 'd@x.com' };
const facility = { id: 9, role: Roles.Facility, name: 'Hub', email: 'h@x.com' };
const admin = { id: 1, role: Roles.Admin, name: 'Root', email: 'r@x.com' };

const makeReward = (over: Partial<Reward> = {}): Reward =>
  ({
    id: 2,
    title: 'Tote',
    description: 'Bag',
    imageUrl: 'https://example.com/t.png',
    pointRequired: 40,
    stockQuantity: 2,
    status: RewardStatus.Active,
    ...over,
  }) as Reward;

const makeRedemption = (over: Partial<Redemption> = {}): Redemption =>
  ({
    id: 11,
    userId: 5,
    user: { id: 5, name: 'Dara', password: 'secret' },
    rewardId: 2,
    reward: makeReward(),
    pointSpent: 40,
    status: RedemptionStatus.Active,
    confirmedById: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    redeemedAt: null,
    ...over,
  }) as unknown as Redemption;

describe('RedemptionsService', () => {
  let repo: any;
  let manager: any;
  let ledger: any;
  let qr: any;
  let service: RedemptionsService;

  beforeEach(() => {
    repo = { find: jest.fn(), findOne: jest.fn() };
    manager = {
      findOne: jest.fn(),
      create: jest.fn((_e, data) => ({ ...data })),
      save: jest.fn(async (_e, row) => ({
        id: 11,
        createdAt: new Date(),
        ...row,
      })),
      update: jest.fn(),
    };
    ledger = { apply: jest.fn().mockResolvedValue({ balanceAfter: 60 }) };
    qr = { verify: jest.fn().mockReturnValue({ t: 'redemption', sub: 11 }) };
    const dataSource = {
      transaction: jest.fn((cb) => cb(manager)),
    } as unknown as DataSource;
    service = new RedemptionsService(repo, dataSource, ledger, qr);
  });

  it('toRedemptionDto never leaks the user password', () => {
    const dto = toRedemptionDto(makeRedemption());
    expect(JSON.stringify(dto)).not.toContain('secret');
    expect(dto.userName).toBe('Dara');
    expect(dto.redeemedAt).toBeNull();
  });

  describe('create', () => {
    it('locks the reward, spends points via the ledger and decrements stock', async () => {
      manager.findOne.mockResolvedValue(makeReward());
      const out = await service.create(user, 2);

      expect(manager.findOne).toHaveBeenCalledWith(
        Reward,
        expect.objectContaining({ lock: { mode: 'pessimistic_write' } }),
      );
      expect(ledger.apply).toHaveBeenCalledWith(
        manager,
        expect.objectContaining({
          userId: 5,
          amount: -40,
          type: PointTransactionType.RedeemReward,
          redemptionId: 11,
        }),
      );
      expect(manager.update).toHaveBeenCalledWith(Reward, 2, {
        stockQuantity: 1,
        status: RewardStatus.Active,
      });
      expect(out.balance).toBe(60);
      expect(out.redemption.pointSpent).toBe(40);
      expect(out.redemption.status).toBe('Active');
    });

    it('takes the price from the reward, not from the caller', async () => {
      manager.findOne.mockResolvedValue(makeReward({ pointRequired: 99 }));
      await service.create(user, 2);
      expect(manager.create).toHaveBeenCalledWith(
        Redemption,
        expect.objectContaining({ userId: 5, pointSpent: 99 }),
      );
    });

    it('sets Out of Stock when the last unit is taken', async () => {
      manager.findOne.mockResolvedValue(makeReward({ stockQuantity: 1 }));
      await service.create(user, 2);
      expect(manager.update).toHaveBeenCalledWith(Reward, 2, {
        stockQuantity: 0,
        status: RewardStatus.OutOfStock,
      });
    });

    it('404s for a missing reward', async () => {
      manager.findOne.mockResolvedValue(null);
      await expect(service.create(user, 2)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it.each([
      [{ status: RewardStatus.Inactive }],
      [{ status: RewardStatus.OutOfStock, stockQuantity: 0 }],
      [{ stockQuantity: 0 }],
    ])('409s when the reward is unavailable (%j)', async (over) => {
      manager.findOne.mockResolvedValue(makeReward(over));
      await expect(service.create(user, 2)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(ledger.apply).not.toHaveBeenCalled();
    });

    it('propagates insufficient points and writes no stock change', async () => {
      manager.findOne.mockResolvedValue(makeReward());
      ledger.apply.mockRejectedValue(
        new BadRequestException('Insufficient points'),
      );
      await expect(service.create(user, 2)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(manager.update).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('scopes a user to own redemptions', async () => {
      repo.find.mockResolvedValue([makeRedemption()]);
      await service.findAll(user);
      expect(repo.find.mock.calls[0][0]).toMatchObject({
        where: { userId: 5 },
        take: 200,
      });
    });

    it('scopes a facility to redemptions it confirmed', async () => {
      repo.find.mockResolvedValue([]);
      await service.findAll(facility);
      expect(repo.find.mock.calls[0][0].where).toEqual({ confirmedById: 9 });
    });

    it('does not filter for admins', async () => {
      repo.find.mockResolvedValue([]);
      await service.findAll(admin);
      expect(repo.find.mock.calls[0][0].where).toBeUndefined();
    });
  });

  describe('findOne', () => {
    it('allows owner, confirming facility and admin', async () => {
      repo.findOne.mockResolvedValue(makeRedemption({ confirmedById: 9 }));
      await expect(service.findOne(user, 11)).resolves.toMatchObject({
        id: 11,
      });
      await expect(service.findOne(facility, 11)).resolves.toMatchObject({
        id: 11,
      });
      await expect(service.findOne(admin, 11)).resolves.toMatchObject({
        id: 11,
      });
    });

    it('403s for another user or an unrelated facility', async () => {
      repo.findOne.mockResolvedValue(makeRedemption());
      await expect(
        service.findOne({ ...user, id: 77 }, 11),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(service.findOne(facility, 11)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('404s when missing', async () => {
      repo.findOne.mockResolvedValue(null);
      await expect(service.findOne(admin, 11)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('confirm', () => {
    it('verifies a redemption token, locks the row and claims it', async () => {
      manager.findOne.mockResolvedValue(makeRedemption());
      repo.findOne.mockResolvedValue(
        makeRedemption({
          status: RedemptionStatus.Inactive,
          confirmedById: 9,
          redeemedAt: new Date('2026-01-02T00:00:00Z'),
        }),
      );
      const out = await service.confirm(facility, 'tok');

      expect(qr.verify).toHaveBeenCalledWith('tok', 'redemption');
      expect(manager.findOne).toHaveBeenCalledWith(
        Redemption,
        expect.objectContaining({ lock: { mode: 'pessimistic_write' } }),
      );
      expect(manager.update).toHaveBeenCalledWith(
        Redemption,
        11,
        expect.objectContaining({
          status: RedemptionStatus.Inactive,
          confirmedById: 9,
          redeemedAt: expect.any(Date),
        }),
      );
      expect(out.status).toBe('Inactive');
      expect(out.redeemedAt).toBe('2026-01-02T00:00:00.000Z');
    });

    it('409s when already claimed', async () => {
      manager.findOne.mockResolvedValue(
        makeRedemption({ status: RedemptionStatus.Inactive }),
      );
      await expect(service.confirm(facility, 'tok')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(manager.update).not.toHaveBeenCalled();
    });

    it('404s when the redemption is gone', async () => {
      manager.findOne.mockResolvedValue(null);
      await expect(service.confirm(facility, 'tok')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('rejects an invalid token before touching the database', async () => {
      qr.verify.mockImplementation(() => {
        throw new BadRequestException('Invalid or expired QR code');
      });
      await expect(service.confirm(facility, 'bad')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(manager.findOne).not.toHaveBeenCalled();
    });
  });
});
