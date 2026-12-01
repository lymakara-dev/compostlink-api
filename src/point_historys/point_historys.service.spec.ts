import { NotFoundException } from '@nestjs/common';
import { PointTransactionType } from 'src/points/entities/point-transaction.entity';
import { PointHistorysService } from './point_historys.service';

const tx = (id: number, amount: number, balanceAfter: number) => ({
  id,
  userId: 7,
  amount,
  type: PointTransactionType.EarnDonation,
  description: `Donation #${id}`,
  balanceAfter,
  donationId: id,
  redemptionId: null,
  createdAt: new Date('2026-02-01T00:00:00Z'),
});

function setup(user: any = { id: 7, totalPoint: 42 }) {
  const transactions = {
    findAndCount: jest.fn().mockResolvedValue([[tx(2, 12, 42), tx(1, 30, 30)], 2]),
  };
  const donations = { find: jest.fn().mockResolvedValue([]) };
  const users = { findOne: jest.fn().mockResolvedValue(user) };
  const service = new PointHistorysService(
    transactions as any,
    donations as any,
    users as any,
  );
  return { service, transactions, donations, users };
}

describe('PointHistorysService', () => {
  it('findMine returns balance, total and signed items, newest first', async () => {
    const { service, transactions } = setup();
    const page = await service.findMine(7, { limit: 10, offset: 5 });
    expect(page.balance).toBe(42);
    expect(page.total).toBe(2);
    expect(page.items[0]).toEqual({
      id: 2,
      amount: 12,
      type: 'EARN_DONATION',
      description: 'Donation #2',
      balanceAfter: 42,
      donationId: 2,
      redemptionId: null,
      createdAt: '2026-02-01T00:00:00.000Z',
    });
    expect(transactions.findAndCount).toHaveBeenCalledWith({
      where: { userId: 7 },
      order: { createdAt: 'DESC', id: 'DESC' },
      take: 10,
      skip: 5,
    });
  });

  it('findMine only reads the caller rows and never exposes userId or password', async () => {
    const { service } = setup();
    const page = await service.findMine(7, { limit: 20, offset: 0 });
    expect(JSON.stringify(page)).not.toMatch(/password|userId/);
  });

  it('findMine 404s for an unknown user', async () => {
    const { service } = setup(null);
    await expect(service.findMine(7, { limit: 1, offset: 0 })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('findAll adds userId to each item and filters when asked', async () => {
    const { service, transactions } = setup();
    const page = await service.findAll({ limit: 20, offset: 0 }, 7);
    expect(page.items.every((i) => i.userId === 7)).toBe(true);
    expect(transactions.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 7 } }),
    );
    await service.findAll({ limit: 20, offset: 0 });
    expect(transactions.findAndCount).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: {} }),
    );
  });

  it('findByUserId keeps the legacy shape', async () => {
    const { service, donations, users } = setup({ id: 7, name: 'Dara' });
    users.findOne.mockResolvedValue({ id: 7, name: 'Dara', password: 'HASH' });
    donations.find.mockResolvedValue([
      {
        id: 1,
        wasteType: 'Food Waste',
        weight: 100,
        status: 'Completed',
        pointsAwarded: 10,
        donatedAt: new Date('2026-01-01T00:00:00Z'),
        facility: { name: 'Hub', password: 'HASH' },
      },
    ]);
    const result = await service.findByUserId(7);
    expect(result).toEqual({
      userId: 7,
      userName: 'Dara',
      donations: [
        {
          id: 1,
          wasteType: 'Food Waste',
          weight: 100,
          status: 'Completed',
          pointsAwarded: 10,
          donatedAt: new Date('2026-01-01T00:00:00Z'),
          facilityName: 'Hub',
        },
      ],
    });
  });
});
