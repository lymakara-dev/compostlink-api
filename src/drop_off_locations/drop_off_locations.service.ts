import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AuthUserInfo } from 'src/common/auth-user.decorator';
import User from 'src/users/entities/user.entity';
import { Roles } from 'src/users/enum/roles.enum';
import { DropOffLocation } from './entities/drop-off-location.entity';
import { CreateDropOffLocationDto } from './dto/create-drop-off-location.dto';
import { UpdateDropOffLocationDto } from './dto/update-drop-off-location.dto';
import { haversineKm } from './geo';

export interface DropOffLocationDto {
  id: number;
  facilityId: number;
  facilityName: string;
  name: string | null;
  address: string | null;
  latitude: number;
  longitude: number;
  isActive: boolean;
  distanceKm?: number;
}

export const MAX_LOCATIONS_PER_FACILITY = 10;
export const MIN_DISTANCE_KM = 0.02; // 20 m
export const LIST_LIMIT = 200;

export function toLocationDto(
  location: DropOffLocation,
  distanceKm?: number,
): DropOffLocationDto {
  const dto: DropOffLocationDto = {
    id: location.id,
    facilityId: location.facilityId,
    facilityName: location.facility?.name ?? '',
    name: location.name,
    address: location.address,
    latitude: location.latitude,
    longitude: location.longitude,
    isActive: location.isActive,
  };
  if (distanceKm !== undefined) dto.distanceKm = distanceKm;
  return dto;
}

@Injectable()
export class DropOffLocationsService {
  constructor(
    @InjectRepository(DropOffLocation)
    private readonly locations: Repository<DropOffLocation>,
    private readonly dataSource: DataSource,
  ) {}

  async findActive(lat?: number, lng?: number): Promise<DropOffLocationDto[]> {
    const hasLat = lat !== undefined;
    const hasLng = lng !== undefined;
    if (hasLat !== hasLng) {
      throw new BadRequestException('lat and lng must be given together');
    }
    if (hasLat && hasLng) {
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
        throw new BadRequestException('lat must be between -90 and 90');
      }
      if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
        throw new BadRequestException('lng must be between -180 and 180');
      }
    }

    // Distance sorting happens in memory, so sort and cap after computing it.
    const rows = await this.locations.find({
      where: { isActive: true },
      relations: { facility: true },
      order: { id: 'ASC' },
    });

    if (hasLat && hasLng) {
      return rows
        .map((row) => ({
          row,
          distance: haversineKm(lat, lng, row.latitude, row.longitude),
        }))
        .sort((a, b) => a.distance - b.distance || a.row.id - b.row.id)
        .slice(0, LIST_LIMIT)
        .map(({ row, distance }) =>
          toLocationDto(row, Math.round(distance * 1000) / 1000),
        );
    }
    return rows.slice(0, LIST_LIMIT).map((row) => toLocationDto(row));
  }

  async findMine(caller: AuthUserInfo): Promise<DropOffLocationDto[]> {
    const rows = await this.locations.find({
      where: { facilityId: caller.id },
      relations: { facility: true },
      order: { id: 'ASC' },
    });
    return rows.map((row) => toLocationDto(row));
  }

  async findOne(caller: AuthUserInfo, id: number): Promise<DropOffLocationDto> {
    const row = await this.locations.findOne({
      where: { id },
      relations: { facility: true },
    });
    const canSeeInactive =
      row && (caller.role === Roles.Admin || row.facilityId === caller.id);
    if (!row || (!row.isActive && !canSeeInactive)) {
      throw new NotFoundException('Drop-off location not found');
    }
    return toLocationDto(row);
  }

  /**
   * Serialises writes per facility by locking the facility user row, so the
   * count and proximity checks cannot race each other.
   */
  private async lockFacility(manager: EntityManager, facilityId: number) {
    await manager.findOne(User, {
      where: { id: facilityId },
      select: { id: true },
      lock: { mode: 'pessimistic_write' },
    });
  }

  private async assertNoActiveNeighbour(
    manager: EntityManager,
    facilityId: number,
    latitude: number,
    longitude: number,
    ignoreId?: number,
  ) {
    const active = await manager.find(DropOffLocation, {
      where: { facilityId, isActive: true },
    });
    const tooClose = active.some(
      (other) =>
        other.id !== ignoreId &&
        haversineKm(latitude, longitude, other.latitude, other.longitude) <=
          MIN_DISTANCE_KM,
    );
    if (tooClose) {
      throw new ConflictException(
        'This facility already has an active location within 20 m',
      );
    }
  }

  async create(
    caller: AuthUserInfo,
    dto: CreateDropOffLocationDto,
  ): Promise<DropOffLocationDto> {
    const savedId = await this.dataSource.transaction(async (manager) => {
      await this.lockFacility(manager, caller.id);

      const count = await manager.count(DropOffLocation, {
        where: { facilityId: caller.id },
      });
      if (count >= MAX_LOCATIONS_PER_FACILITY) {
        throw new ConflictException(
          `A facility can have at most ${MAX_LOCATIONS_PER_FACILITY} locations`,
        );
      }
      await this.assertNoActiveNeighbour(
        manager,
        caller.id,
        dto.latitude,
        dto.longitude,
      );

      const saved = await manager.save(
        DropOffLocation,
        manager.create(DropOffLocation, {
          facilityId: caller.id,
          name: dto.name ?? null,
          address: dto.address ?? null,
          latitude: dto.latitude,
          longitude: dto.longitude,
          isActive: true,
        }),
      );
      return saved.id;
    });
    return this.findOne(caller, savedId);
  }

  private async loadOwned(
    manager: EntityManager,
    caller: AuthUserInfo,
    id: number,
  ): Promise<DropOffLocation> {
    const row = await manager.findOne(DropOffLocation, { where: { id } });
    if (!row) throw new NotFoundException('Drop-off location not found');
    if (caller.role !== Roles.Admin && row.facilityId !== caller.id) {
      throw new ForbiddenException('Not your location');
    }
    return row;
  }

  async update(
    caller: AuthUserInfo,
    id: number,
    dto: UpdateDropOffLocationDto,
  ): Promise<DropOffLocationDto> {
    await this.dataSource.transaction(async (manager) => {
      const probe = await this.loadOwned(manager, caller, id);
      await this.lockFacility(manager, probe.facilityId);
      // Re-read under the lock.
      const row = await this.loadOwned(manager, caller, id);

      const latitude = dto.latitude ?? row.latitude;
      const longitude = dto.longitude ?? row.longitude;
      const isActive = dto.isActive ?? row.isActive;

      const moved = latitude !== row.latitude || longitude !== row.longitude;
      const reactivated = isActive && !row.isActive;
      if (isActive && (moved || reactivated)) {
        await this.assertNoActiveNeighbour(
          manager,
          row.facilityId,
          latitude,
          longitude,
          row.id,
        );
      }

      row.latitude = latitude;
      row.longitude = longitude;
      row.isActive = isActive;
      if (dto.name !== undefined) row.name = dto.name;
      if (dto.address !== undefined) row.address = dto.address;
      await manager.save(DropOffLocation, row);
    });
    return this.findOne(caller, id);
  }

  async remove(caller: AuthUserInfo, id: number): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const row = await this.loadOwned(manager, caller, id);
      await manager.delete(DropOffLocation, row.id);
    });
  }
}
