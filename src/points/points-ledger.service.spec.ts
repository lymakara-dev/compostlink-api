import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { PointsLedgerService } from './points-ledger.service';
import { PointTransactionType } from './entities/point-transaction.entity';
import { calculatePoints } from './points.calculator';

describe('calculatePoints', () => {
  it('awards 1 point per 10 g, rounded down', () => {
    expect(calculatePoints(9.99, 'Food Waste')).toBe(0);
    expect(calculatePoints(10, 'Food Waste')).toBe(1);
    expect(calculatePoints(1999, 'Vegetable Scraps')).toBe(199);
  });

  it('returns 0 for invalid weights', () => {
    expect(calculatePoints(0, 'Food Waste')).toBe(0);
    expect(calculatePoints(-5, 'Food Waste')).toBe(0);
    expect(calculatePoints(NaN, 'Food Waste')).toBe(0);
  });
});

describe('PointsLedgerService', () => {
  const service = new PointsLedgerService();

  const makeManager = (user: any) => {
    const manager = {
      findOne: jest.fn().mockResolvedValue(user),
      update: jest.fn().mockResolvedValue(undefined),
      create: jest.fn((_entity, data) => ({ ...data })),
      save: jest.fn(async (_entity, row) => ({ id: 1, ...row })),
    };
    return manager as unknown as EntityManager & typeof manager;
  };

  it('credits points and records balanceAfter', async () => {
    const manager = makeManager({ id: 5, totalPoint: 10 });
    const row = await service.apply(manager, {
      userId: 5,
      amount: 25,
      type: PointTransactionType.EarnDonation,
      donationId: 3,
    });
    expect(manager.update).toHaveBeenCalledWith(expect.anything(), 5, {
      totalPoint: 35,
    });
    expect(row.balanceAfter).toBe(35);
    expect(row.donationId).toBe(3);
    expect(manager.findOne).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ lock: { mode: 'pessimistic_write' } }),
    );
  });

  it('rejects spending more than the balance', async () => {
    const manager = makeManager({ id: 5, totalPoint: 10 });
    await expect(
      service.apply(manager, {
        userId: 5,
        amount: -11,
        type: PointTransactionType.RedeemReward,
      }),
    ).rejects.toThrow(BadRequestException);
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('rejects zero and fractional amounts', async () => {
    const manager = makeManager({ id: 5, totalPoint: 10 });
    for (const amount of [0, 1.5]) {
      await expect(
        service.apply(manager, {
          userId: 5,
          amount,
          type: PointTransactionType.Adjustment,
        }),
      ).rejects.toThrow(BadRequestException);
    }
  });

  it('throws when the user does not exist', async () => {
    const manager = makeManager(null);
    await expect(
      service.apply(manager, {
        userId: 9,
        amount: 1,
        type: PointTransactionType.Adjustment,
      }),
    ).rejects.toThrow(NotFoundException);
  });
});
