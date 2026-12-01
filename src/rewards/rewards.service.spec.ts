import { ConflictException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Reward, RewardStatus } from './entities/reward.entity';
import {
  resolveRewardStatus,
  RewardsService,
  toRewardDto,
} from './rewards.service';

const makeReward = (over: Partial<Reward> = {}): Reward =>
  ({
    id: 1,
    title: 'Tote bag',
    description: 'Canvas',
    imageUrl: 'https://example.com/a.png',
    pointRequired: 50,
    stockQuantity: 3,
    status: RewardStatus.Active,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...over,
  }) as Reward;

describe('resolveRewardStatus', () => {
  it('sets Out of Stock at zero stock', () => {
    expect(resolveRewardStatus(RewardStatus.Active, 0)).toBe(
      RewardStatus.OutOfStock,
    );
  });
  it('sets Active when stock is raised on an Out of Stock reward', () => {
    expect(resolveRewardStatus(RewardStatus.OutOfStock, 5)).toBe(
      RewardStatus.Active,
    );
  });
  it('keeps Inactive regardless of stock', () => {
    expect(resolveRewardStatus(RewardStatus.Inactive, 0)).toBe(
      RewardStatus.Inactive,
    );
    expect(resolveRewardStatus(RewardStatus.Inactive, 9)).toBe(
      RewardStatus.Inactive,
    );
  });
});

describe('RewardsService', () => {
  let repo: any;
  let redemptions: any;
  let manager: any;
  let dataSource: DataSource;
  let service: RewardsService;

  beforeEach(() => {
    repo = {
      find: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn((data) => ({ ...data })),
      save: jest.fn(async (row) => ({ id: 7, ...row })),
    };
    redemptions = {};
    manager = {
      findOne: jest.fn(),
      save: jest.fn(async (_e, row) => row),
      count: jest.fn(),
      delete: jest.fn(),
    };
    dataSource = {
      transaction: jest.fn((cb) => cb(manager)),
    } as unknown as DataSource;
    service = new RewardsService(repo, redemptions, dataSource);
  });

  it('toRewardDto exposes only contract fields', () => {
    const dto = toRewardDto(makeReward());
    expect(Object.keys(dto).sort()).toEqual(
      [
        'description',
        'id',
        'imageUrl',
        'pointRequired',
        'status',
        'stockQuantity',
        'title',
      ].sort(),
    );
  });

  it('findAll hides Inactive by default and orders by id', async () => {
    repo.find.mockResolvedValue([makeReward()]);
    await service.findAll(false);
    const args = repo.find.mock.calls[0][0];
    expect(args.order).toEqual({ id: 'ASC' });
    expect(args.where.status._value).toEqual([
      RewardStatus.Active,
      RewardStatus.OutOfStock,
    ]);
  });

  it('findAll includes everything for includeInactive', async () => {
    repo.find.mockResolvedValue([]);
    await service.findAll(true);
    expect(repo.find.mock.calls[0][0].where).toBeUndefined();
  });

  it('findOne returns 404 for Inactive when not admin', async () => {
    repo.findOne.mockResolvedValue(
      makeReward({ status: RewardStatus.Inactive }),
    );
    await expect(service.findOne(1, false)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.findOne(1, true)).resolves.toMatchObject({ id: 1 });
  });

  it('findOne returns 404 when missing', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.findOne(1, true)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('create stores only picked fields and derives status from stock', async () => {
    const dto: any = {
      title: 'Mug',
      imageUrl: 'https://example.com/m.png',
      pointRequired: 10,
      stockQuantity: 0,
      id: 999,
      createdAt: 'x',
    };
    const out = await service.create(dto);
    const created = repo.create.mock.calls[0][0];
    expect(created.id).toBeUndefined();
    expect(created.description).toBe('');
    expect(created.status).toBe(RewardStatus.OutOfStock);
    expect(out.id).toBe(7);
  });

  it('update locks the row and re-activates when stock is raised', async () => {
    manager.findOne.mockResolvedValue(
      makeReward({ stockQuantity: 0, status: RewardStatus.OutOfStock }),
    );
    const out = await service.update(1, { stockQuantity: 4 });
    expect(manager.findOne).toHaveBeenCalledWith(
      Reward,
      expect.objectContaining({ lock: { mode: 'pessimistic_write' } }),
    );
    expect(out.status).toBe(RewardStatus.Active);
    expect(out.stockQuantity).toBe(4);
  });

  it('update sets Out of Stock when stock becomes 0', async () => {
    manager.findOne.mockResolvedValue(makeReward());
    const out = await service.update(1, { stockQuantity: 0 });
    expect(out.status).toBe(RewardStatus.OutOfStock);
  });

  it('update 404s for a missing reward', async () => {
    manager.findOne.mockResolvedValue(null);
    await expect(service.update(1, {})).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('remove returns 409 when redemptions reference the reward', async () => {
    manager.findOne.mockResolvedValue(makeReward());
    manager.count.mockResolvedValue(2);
    await expect(service.remove(1)).rejects.toBeInstanceOf(ConflictException);
    expect(manager.delete).not.toHaveBeenCalled();
  });

  it('remove deletes an unused reward', async () => {
    manager.findOne.mockResolvedValue(makeReward());
    manager.count.mockResolvedValue(0);
    await service.remove(1);
    expect(manager.delete).toHaveBeenCalledWith(Reward, 1);
  });
});
