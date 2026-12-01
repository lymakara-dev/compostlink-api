import { BadRequestException } from '@nestjs/common';
import { PointHistorysController } from './point_historys.controller';

const caller = { id: 7, role: 'User', name: 'Dara', email: 'd@x.io' } as any;

describe('PointHistorysController', () => {
  const service = {
    findMine: jest.fn().mockResolvedValue({ balance: 1, total: 0, items: [] }),
    findAll: jest.fn().mockResolvedValue({ total: 0, items: [] }),
    findByUserId: jest.fn().mockResolvedValue({ userId: 7 }),
  };
  const controller = new PointHistorysController(service as any);

  beforeEach(() => jest.clearAllMocks());

  it('GET me parses pagination and uses the caller id', async () => {
    await controller.me(caller, '5', '10');
    expect(service.findMine).toHaveBeenCalledWith(7, { limit: 5, offset: 10 });
  });

  it('GET me rejects a non numeric limit', () => {
    expect(() => controller.me(caller, 'abc', '0')).toThrow(BadRequestException);
  });

  it('GET user (legacy) uses the caller id only', async () => {
    await controller.getUser(caller);
    expect(service.findByUserId).toHaveBeenCalledWith(7);
  });

  it('GET list forwards the optional userId filter', async () => {
    await controller.findAll(undefined, undefined, 3);
    expect(service.findAll).toHaveBeenCalledWith({ limit: 20, offset: 0 }, 3);
  });

  it('exposes no write handlers', () => {
    for (const name of ['create', 'update', 'remove']) {
      expect((controller as any)[name]).toBeUndefined();
    }
  });
});
