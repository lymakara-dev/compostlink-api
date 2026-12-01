import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Roles } from 'src/users/enum/roles.enum';
import { DropOffLocation } from './entities/drop-off-location.entity';
import { DropOffLocationsService } from './drop_off_locations.service';

const facility = { id: 9, role: Roles.Facility, name: 'Hub', email: 'h@x.com' };
const other = { id: 10, role: Roles.Facility, name: 'Other', email: 'o@x.com' };
const admin = { id: 1, role: Roles.Admin, name: 'Root', email: 'r@x.com' };
const user = { id: 5, role: Roles.User, name: 'Dara', email: 'd@x.com' };

const makeLoc = (over: Partial<DropOffLocation> = {}): DropOffLocation =>
  ({
    id: 1,
    facilityId: 9,
    facility: { id: 9, name: 'Hub', password: 'secret' },
    name: 'Main',
    address: 'Street 1',
    latitude: 11.5,
    longitude: 104.9,
    isActive: true,
    ...over,
  }) as unknown as DropOffLocation;

describe('DropOffLocationsService', () => {
  let repo: any;
  let manager: any;
  let service: DropOffLocationsService;

  beforeEach(() => {
    repo = { find: jest.fn(), findOne: jest.fn() };
    manager = {
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn((_e, data) => ({ ...data })),
      save: jest.fn(async (_e, row) => ({ id: 42, ...row })),
      delete: jest.fn(),
    };
    const dataSource = {
      transaction: jest.fn((cb) => cb(manager)),
    } as unknown as DataSource;
    service = new DropOffLocationsService(repo, dataSource);
  });

  describe('findActive', () => {
    it('returns active locations without distance when no coordinates', async () => {
      repo.find.mockResolvedValue([makeLoc()]);
      const out = await service.findActive();
      expect(repo.find.mock.calls[0][0].where).toEqual({ isActive: true });
      expect(out[0].distanceKm).toBeUndefined();
      expect(out[0].facilityName).toBe('Hub');
      expect(JSON.stringify(out)).not.toContain('secret');
    });

    it('adds distanceKm and sorts ascending', async () => {
      repo.find.mockResolvedValue([
        makeLoc({ id: 1, latitude: 12.0, longitude: 105.0 }),
        makeLoc({ id: 2, latitude: 11.501, longitude: 104.9 }),
      ]);
      const out = await service.findActive(11.5, 104.9);
      expect(out.map((l) => l.id)).toEqual([2, 1]);
      expect(out[0].distanceKm).toBeCloseTo(0.111, 2);
      expect(out[1].distanceKm!).toBeGreaterThan(out[0].distanceKm!);
    });

    it('caps results at 200', async () => {
      repo.find.mockResolvedValue(
        Array.from({ length: 250 }, (_, i) => makeLoc({ id: i + 1 })),
      );
      expect(await service.findActive()).toHaveLength(200);
      expect(await service.findActive(11.5, 104.9)).toHaveLength(200);
    });

    it('400s for only one coordinate or out-of-range values', async () => {
      await expect(service.findActive(11.5, undefined)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(service.findActive(91, 0)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(service.findActive(0, 181)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('findOne', () => {
    it('hides inactive locations from other callers', async () => {
      repo.findOne.mockResolvedValue(makeLoc({ isActive: false }));
      await expect(service.findOne(user, 1)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await expect(service.findOne(other, 1)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await expect(service.findOne(facility, 1)).resolves.toMatchObject({
        id: 1,
      });
      await expect(service.findOne(admin, 1)).resolves.toMatchObject({ id: 1 });
    });

    it('404s when missing', async () => {
      repo.findOne.mockResolvedValue(null);
      await expect(service.findOne(user, 1)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  it('findMine filters by the caller id and includes inactive', async () => {
    repo.find.mockResolvedValue([makeLoc({ isActive: false })]);
    const out = await service.findMine(facility);
    expect(repo.find.mock.calls[0][0].where).toEqual({ facilityId: 9 });
    expect(out[0].isActive).toBe(false);
  });

  describe('create', () => {
    const dto = { latitude: 11.5, longitude: 104.9, name: 'N', address: 'A' };

    it('takes facilityId from the caller and ignores extra fields', async () => {
      repo.findOne.mockResolvedValue(makeLoc({ id: 42 }));
      await service.create(facility, {
        ...dto,
        facilityId: 123,
        isActive: false,
      } as any);
      expect(manager.create).toHaveBeenCalledWith(
        DropOffLocation,
        expect.objectContaining({ facilityId: 9, isActive: true }),
      );
    });

    it('409s at 10 locations', async () => {
      manager.count.mockResolvedValue(10);
      await expect(service.create(facility, dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('409s when an active location is within 20 m', async () => {
      // about 11 m north
      manager.find.mockResolvedValue([makeLoc({ latitude: 11.5001 })]);
      await expect(service.create(facility, dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('allows a location further than 20 m away', async () => {
      // about 33 m north
      manager.find.mockResolvedValue([makeLoc({ latitude: 11.5003 })]);
      repo.findOne.mockResolvedValue(makeLoc({ id: 42 }));
      await expect(service.create(facility, dto)).resolves.toMatchObject({
        id: 42,
      });
    });
  });

  describe('update', () => {
    it('403s when another facility edits', async () => {
      manager.findOne.mockResolvedValue(makeLoc());
      await expect(
        service.update(other, 1, { name: 'x' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('404s when missing', async () => {
      manager.findOne.mockResolvedValue(null);
      await expect(service.update(admin, 1, {})).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('lets the owner and an admin update and picks only known fields', async () => {
      manager.findOne.mockImplementation(async (entity: any) =>
        entity === DropOffLocation ? makeLoc() : { id: 9 },
      );
      repo.findOne.mockResolvedValue(makeLoc({ name: 'New' }));
      await service.update(admin, 1, {
        name: 'New',
        facilityId: 77,
      } as any);
      const saved = manager.save.mock.calls[0][1];
      expect(saved.facilityId).toBe(9);
      expect(saved.name).toBe('New');
    });

    it('409s when moving next to another active location', async () => {
      manager.findOne.mockImplementation(async (entity: any) =>
        entity === DropOffLocation ? makeLoc({ id: 1 }) : { id: 9 },
      );
      manager.find.mockResolvedValue([
        makeLoc({ id: 2, latitude: 12.0, longitude: 105.0 }),
      ]);
      await expect(
        service.update(facility, 1, { latitude: 12.0001, longitude: 105.0 }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('ignores itself in the proximity check', async () => {
      manager.findOne.mockImplementation(async (entity: any) =>
        entity === DropOffLocation ? makeLoc({ id: 1 }) : { id: 9 },
      );
      manager.find.mockResolvedValue([makeLoc({ id: 1 })]);
      repo.findOne.mockResolvedValue(makeLoc());
      await expect(
        service.update(facility, 1, { latitude: 11.50001 }),
      ).resolves.toBeDefined();
    });

    it('does not run the proximity check when deactivating', async () => {
      manager.findOne.mockImplementation(async (entity: any) =>
        entity === DropOffLocation ? makeLoc({ id: 1 }) : { id: 9 },
      );
      repo.findOne.mockResolvedValue(makeLoc({ isActive: false }));
      await service.update(facility, 1, { isActive: false });
      expect(manager.find).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('hard deletes for the owner', async () => {
      manager.findOne.mockResolvedValue(makeLoc());
      await service.remove(facility, 1);
      expect(manager.delete).toHaveBeenCalledWith(DropOffLocation, 1);
    });

    it('403s for another facility and allows admin', async () => {
      manager.findOne.mockResolvedValue(makeLoc());
      await expect(service.remove(other, 1)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      await service.remove(admin, 1);
      expect(manager.delete).toHaveBeenCalledTimes(1);
    });

    it('404s when missing', async () => {
      manager.findOne.mockResolvedValue(null);
      await expect(service.remove(facility, 1)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
