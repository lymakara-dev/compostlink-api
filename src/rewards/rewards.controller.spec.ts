import { RewardsController } from './rewards.controller';
import { Roles } from 'src/users/enum/roles.enum';

describe('RewardsController', () => {
  const service: any = {
    findAll: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue({}),
  };
  const controller = new RewardsController(service);
  const user = (role: Roles) => ({ id: 1, role, name: 'n', email: 'e' });

  beforeEach(() => jest.clearAllMocks());

  it('ignores includeInactive for non-admins', async () => {
    await controller.findAll(user(Roles.User), 'true');
    expect(service.findAll).toHaveBeenCalledWith(false);
  });

  it('honours includeInactive for admins only when exactly "true"', async () => {
    await controller.findAll(user(Roles.Admin), 'true');
    expect(service.findAll).toHaveBeenLastCalledWith(true);
    await controller.findAll(user(Roles.Admin), 'yes');
    expect(service.findAll).toHaveBeenLastCalledWith(false);
  });

  it('passes the admin flag to findOne', async () => {
    await controller.findOne(user(Roles.Admin), 3);
    expect(service.findOne).toHaveBeenCalledWith(3, true);
    await controller.findOne(user(Roles.Facility), 3);
    expect(service.findOne).toHaveBeenLastCalledWith(3, false);
  });

  it('declares Admin role on write routes', () => {
    const proto = RewardsController.prototype;
    for (const name of ['create', 'update', 'remove'] as const) {
      expect(Reflect.getMetadata('roles', proto[name])).toEqual([Roles.Admin]);
    }
  });
});
