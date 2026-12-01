import { WasteDonation } from './entities/waste_donation.entity';
import { DonationStatus } from './enums/donation-status.enum';

export interface DonationDto {
  id: number;
  wasteType: string;
  weight: number;
  pointsAwarded: number;
  status: DonationStatus;
  scheduleTime: string | null;
  donatedAt: string;
  completedAt: string | null;
  updatedAt: string;
  donorId: number;
  donorName: string;
  facilityId: number;
  facilityName: string;
}

export interface DonationSummary {
  donationCount: number;
  totalWeight: number;
  pendingCount: number;
  donations: DonationDto[];
}

const iso = (value: Date | string | null | undefined): string | null =>
  value ? new Date(value).toISOString() : null;

/** Explicit mapping so a `User` entity (and its password) never reaches a response. */
export function toDonationDto(donation: WasteDonation): DonationDto {
  return {
    id: donation.id,
    wasteType: donation.wasteType,
    weight: Number(donation.weight),
    pointsAwarded: donation.pointsAwarded,
    status: donation.status,
    scheduleTime: iso(donation.scheduleTime),
    donatedAt: iso(donation.donatedAt) as string,
    completedAt: iso(donation.completedAt),
    updatedAt: iso(donation.updatedAt) as string,
    donorId: donation.user.id,
    donorName: donation.user.name,
    facilityId: donation.facility.id,
    facilityName: donation.facility.name,
  };
}
