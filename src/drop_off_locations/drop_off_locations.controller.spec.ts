import { validate } from 'class-validator';
import { Roles } from 'src/users/enum/roles.enum';
import { DropOffLocationsController } from './drop_off_locations.controller';
import { CreateDropOffLocationDto } from './dto/create-drop-off-location.dto';

describe('DropOffLocationsController', () => {
  const service: any = {
    findActive: jest.fn().mockResolvedValue([]),
    findMine: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockResolvedValue({}),
  };
  const controller = new DropOffLocationsController(service);
  const facility = { id: 9, role: Roles.Facility, name: 'n', email: 'e' };

  it('passes lat and lng through', async () => {
    await controller.findActive(1, 2);
    expect(service.findActive).toHaveBeenCalledWith(1, 2);
  });

  it('declares roles per route', () => {
    const proto = DropOffLocationsController.prototype;
    expect(Reflect.getMetadata('roles', proto.findMine)).toEqual([
      Roles.Facility,
    ]);
    expect(Reflect.getMetadata('roles', proto.create)).toEqual([
      Roles.Facility,
    ]);
    expect(Reflect.getMetadata('roles', proto.update)).toEqual([
      Roles.Facility,
      Roles.Admin,
    ]);
    expect(Reflect.getMetadata('roles', proto.remove)).toEqual([
      Roles.Facility,
      Roles.Admin,
    ]);
  });

  it('declares mine before :id', () => {
    const names = Object.getOwnPropertyNames(
      DropOffLocationsController.prototype,
    );
    expect(names.indexOf('findMine')).toBeLessThan(names.indexOf('findOne'));
  });

  it('forwards create to the service with the caller', async () => {
    const dto = { latitude: 1, longitude: 2 };
    await controller.create(facility, dto);
    expect(service.create).toHaveBeenCalledWith(facility, dto);
  });
});

describe('CreateDropOffLocationDto validation', () => {
  const build = (data: object) =>
    Object.assign(new CreateDropOffLocationDto(), data);

  it('accepts valid input', async () => {
    expect(await validate(build({ latitude: 11.5, longitude: 104.9 }))).toEqual(
      [],
    );
  });

  it.each([
    [{ latitude: 91, longitude: 0 }],
    [{ latitude: 0, longitude: -181 }],
    [{ latitude: 'a', longitude: 0 }],
    [{ latitude: NaN, longitude: 0 }],
    [{ latitude: 0, longitude: 0, address: 'x'.repeat(256) }],
    [{ latitude: 0, longitude: 0, name: 'x'.repeat(101) }],
  ])('rejects %j', async (data) => {
    expect((await validate(build(data))).length).toBeGreaterThan(0);
  });
});
