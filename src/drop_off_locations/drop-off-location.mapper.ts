import { DropOffLocation } from './entities/drop-off-location.entity';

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

/** Picks explicit fields. Only the facility name is read from the user relation. */
export function toDropOffLocationDto(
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
