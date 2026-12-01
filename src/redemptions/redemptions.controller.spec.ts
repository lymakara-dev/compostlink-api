import { Roles } from 'src/users/enum/roles.enum';
import { RedemptionsController } from './redemptions.controller';

describe('RedemptionsController', () => {
  const service: any = {
    create: jest.fn().mockResolvedValue({}),
    confirm: jest.fn().mockResolvedValue({}),
  };
  const controller = new RedemptionsController(service);
  const user = { id: 5, role: Roles.User, name: 'n', email: 'e' };

  it('create uses only rewardId from the body', async () => {
    const body: any = { rewardId: 3, pointSpent: 0, userId: 99 };
    await controller.create(user, body);
    expect(service.create).toHaveBeenCalledWith(user, 3);
  });

  it('confirm passes the qr token', async () => {
    await controller.confirm(user, { qrToken: 'abc' });
    expect(service.confirm).toHaveBeenCalledWith(user, 'abc');
  });

  it('restricts roles per route', () => {
    const proto = RedemptionsController.prototype;
    expect(Reflect.getMetadata('roles', proto.create)).toEqual([Roles.User]);
    expect(Reflect.getMetadata('roles', proto.confirm)).toEqual([
      Roles.Facility,
    ]);
  });

  it('declares confirm before :id', () => {
    const names = Object.getOwnPropertyNames(RedemptionsController.prototype);
    expect(names.indexOf('confirm')).toBeLessThan(names.indexOf('findOne'));
  });
});
