import { BadRequestException } from '@nestjs/common';
import { Roles } from 'src/users/enum/roles.enum';
import { WasteDonationsController } from './waste_donations.controller';

const user = { id: 1, role: Roles.User, name: 'Dara', email: 'd@x.io' };

describe('WasteDonationsController', () => {
  const service: any = {
    create: jest.fn(),
    record: jest.fn(),
    findMine: jest.fn(),
    findIncoming: jest.fn(),
    findAll: jest.fn(),
    complete: jest.fn(),
    update: jest.fn(),
  };
  const controller = new WasteDonationsController(service);

  beforeEach(() => jest.clearAllMocks());

  it('create forwards only picked fields (no status, points or user id)', () => {
    controller.create(user, {
      facilityId: 2,
      wasteType: 'Food Waste',
      weight: 50,
      status: 'Completed',
      pointsAwarded: 9999,
      userId: 77,
    } as any);
    expect(service.create).toHaveBeenCalledWith(user, {
      facilityId: 2,
      wasteType: 'Food Waste',
      weight: 50,
      scheduleTime: undefined,
    });
  });

  it('record forwards only picked fields', () => {
    controller.record(user, {
      qrToken: 't',
      wasteType: 'Food Waste',
      weight: 50,
      pointsAwarded: 9999,
    } as any);
    expect(service.record).toHaveBeenCalledWith(user, {
      qrToken: 't',
      wasteType: 'Food Waste',
      weight: 50,
    });
  });

  it('complete and update ignore extra body fields', () => {
    controller.complete(user, 3, { weight: 10, pointsAwarded: 5 } as any);
    expect(service.complete).toHaveBeenCalledWith(user, 3, { weight: 10 });
    controller.update(user, 3, { weight: 10, status: 'Completed' } as any);
    expect(service.update).toHaveBeenCalledWith(user, 3, {
      wasteType: undefined,
      weight: 10,
      scheduleTime: undefined,
    });
  });

  it('list endpoints parse pagination and status', () => {
    controller.mine(user, 'Pending', '5', '10');
    expect(service.findMine).toHaveBeenCalledWith(user, 'Pending', {
      limit: 5,
      offset: 10,
    });
    controller.incoming(user, undefined, undefined, undefined);
    expect(service.findIncoming).toHaveBeenCalledWith(user, undefined, {
      limit: 20,
      offset: 0,
    });
    expect(() => controller.findAll('Nope')).toThrow(BadRequestException);
    expect(() => controller.mine(user, undefined, '-1')).toThrow(
      BadRequestException,
    );
  });
});
