import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  EntityManager,
  FindOptionsSelect,
  FindOptionsWhere,
  Repository,
} from 'typeorm';
import { AuthUserInfo } from 'src/common/auth-user.decorator';
import { Paged, Pagination } from 'src/common/pagination';
import { PointTransactionType } from 'src/points/entities/point-transaction.entity';
import { PointsLedgerService } from 'src/points/points-ledger.service';
import { calculatePoints } from 'src/points/points.calculator';
import { QrTokenService } from 'src/qr/qr-token.service';
import User from 'src/users/entities/user.entity';
import { Roles } from 'src/users/enum/roles.enum';
import { CompleteDonationDto } from './dto/complete-donation.dto';
import { CreateDonationRequestDto } from './dto/create-donation-request.dto';
import { RecordDonationDto } from './dto/record-donation.dto';
import { UpdateDonationDto } from './dto/update-donation.dto';
import {
  DonationDto,
  DonationSummary,
  toDonationDto,
} from './donation.mapper';
import { WasteDonation } from './entities/waste_donation.entity';
import { DonationStatus } from './enums/donation-status.enum';

export const MAX_PENDING_PER_DONOR = 10;
export const MAX_SUMMARY_ITEMS = 1000;

/** Loads only the user fields the DTO needs. The password hash is never selected. */
const DONATION_RELATIONS = { user: true, facility: true } as const;
const DONATION_SELECT: FindOptionsSelect<WasteDonation> = {
  id: true,
  wasteType: true,
  weight: true,
  scheduleTime: true,
  status: true,
  pointsAwarded: true,
  donatedAt: true,
  completedAt: true,
  updatedAt: true,
  user: { id: true, name: true },
  facility: { id: true, name: true },
};

export function parseDonationStatus(
  value: string | undefined,
): DonationStatus | undefined {
  if (value === undefined || value === '') return undefined;
  if (!Object.values(DonationStatus).includes(value as DonationStatus)) {
    throw new BadRequestException(
      `status must be one of: ${Object.values(DonationStatus).join(', ')}`,
    );
  }
  return value as DonationStatus;
}

@Injectable()
export class WasteDonationsService {
  constructor(
    @InjectRepository(WasteDonation)
    private readonly donations: Repository<WasteDonation>,
    private readonly dataSource: DataSource,
    private readonly ledger: PointsLedgerService,
    private readonly qrTokens: QrTokenService,
  ) {}

  // ---------------------------------------------------------------- helpers

  private parseFutureDate(value: string): Date {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('scheduleTime must be a valid date');
    }
    if (date.getTime() <= Date.now()) {
      throw new BadRequestException('scheduleTime must be in the future');
    }
    return date;
  }

  /** Reads the donation with donor and facility names, or throws 404. */
  private async loadDto(id: number): Promise<DonationDto> {
    const donation = await this.donations.findOne({
      where: { id },
      relations: DONATION_RELATIONS,
      select: DONATION_SELECT,
    });
    if (!donation) throw new NotFoundException(`Donation ${id} not found`);
    return toDonationDto(donation);
  }

  /**
   * Locks the donation row (no joins, so Postgres accepts FOR UPDATE), then
   * reads it with donor and facility ids for permission checks.
   */
  private async lockDonation(
    manager: EntityManager,
    id: number,
  ): Promise<WasteDonation> {
    const locked = await manager.findOne(WasteDonation, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!locked) throw new NotFoundException(`Donation ${id} not found`);
    const donation = await manager.findOne(WasteDonation, {
      where: { id },
      relations: DONATION_RELATIONS,
      select: DONATION_SELECT,
    });
    if (!donation) throw new NotFoundException(`Donation ${id} not found`);
    return donation;
  }

  private async page(
    where: FindOptionsWhere<WasteDonation>,
    { limit, offset }: Pagination,
  ): Promise<Paged<DonationDto>> {
    const [rows, total] = await this.donations.findAndCount({
      where,
      relations: DONATION_RELATIONS,
      select: DONATION_SELECT,
      order: { donatedAt: 'DESC', id: 'DESC' },
      take: limit,
      skip: offset,
    });
    return { total, items: rows.map(toDonationDto) };
  }

  private async summary(
    side: 'user' | 'facility',
    id: number,
  ): Promise<DonationSummary> {
    const completed = {
      [side]: { id },
      status: DonationStatus.Completed,
    } as FindOptionsWhere<WasteDonation>;
    const pending = {
      [side]: { id },
      status: DonationStatus.Pending,
    } as FindOptionsWhere<WasteDonation>;

    const [donationCount, totalWeight, pendingCount, rows] = await Promise.all([
      this.donations.count({ where: completed }),
      this.donations.sum('weight', completed),
      this.donations.count({ where: pending }),
      this.donations.find({
        where: completed,
        relations: DONATION_RELATIONS,
        select: DONATION_SELECT,
        order: { donatedAt: 'DESC', id: 'DESC' },
        take: MAX_SUMMARY_ITEMS,
      }),
    ]);
    return {
      donationCount,
      totalWeight: Number(totalWeight ?? 0),
      pendingCount,
      donations: rows.map(toDonationDto),
    };
  }

  // ----------------------------------------------------------------- create

  /** Donor request. Creates a Pending donation with 0 points. */
  async create(
    donor: AuthUserInfo,
    dto: CreateDonationRequestDto,
  ): Promise<DonationDto & { estimatedPoints: number }> {
    const scheduleTime =
      dto.scheduleTime !== undefined && dto.scheduleTime !== null
        ? this.parseFutureDate(dto.scheduleTime)
        : null;

    const id = await this.dataSource.transaction(async (manager) => {
      // Serialize concurrent requests of one donor so the Pending cap holds.
      const donorRow = await manager.findOne(User, {
        where: { id: donor.id, role: Roles.User },
        lock: { mode: 'pessimistic_write' },
      });
      if (!donorRow) throw new NotFoundException('Donor not found');

      const facility = await manager.findOne(User, {
        where: { id: dto.facilityId, role: Roles.Facility },
      });
      if (!facility) throw new NotFoundException('Facility not found');

      const pending = await manager.count(WasteDonation, {
        where: { user: { id: donor.id }, status: DonationStatus.Pending },
      });
      if (pending >= MAX_PENDING_PER_DONOR) {
        throw new ConflictException(
          `You can have at most ${MAX_PENDING_PER_DONOR} pending donations`,
        );
      }

      const created = manager.create(WasteDonation, {
        wasteType: dto.wasteType,
        weight: dto.weight,
        scheduleTime,
        status: DonationStatus.Pending,
        pointsAwarded: 0,
        completedAt: null,
        user: { id: donor.id },
        facility: { id: facility.id },
      });
      const saved = await manager.save(WasteDonation, created);
      return saved.id;
    });

    const result = await this.loadDto(id);
    return {
      ...result,
      estimatedPoints: calculatePoints(dto.weight, dto.wasteType),
    };
  }

  /** QR flow. The calling facility records a Completed donation for a scanned donor. */
  async record(
    facility: AuthUserInfo,
    dto: RecordDonationDto,
  ): Promise<{
    donation: DonationDto;
    pointsAwarded: number;
    donor: { id: number; name: string };
  }> {
    const payload = this.qrTokens.verify(dto.qrToken, 'donor');
    const pointsAwarded = calculatePoints(dto.weight, dto.wasteType);

    const { id, donor } = await this.dataSource.transaction(async (manager) => {
      const donorRow = await manager.findOne(User, {
        where: { id: payload.sub, role: Roles.User },
      });
      if (!donorRow) throw new NotFoundException('Donor not found');

      const created = manager.create(WasteDonation, {
        wasteType: dto.wasteType,
        weight: dto.weight,
        scheduleTime: null,
        status: DonationStatus.Completed,
        pointsAwarded,
        completedAt: new Date(),
        user: { id: donorRow.id },
        facility: { id: facility.id },
      });
      const saved = await manager.save(WasteDonation, created);

      if (pointsAwarded > 0) {
        await this.ledger.apply(manager, {
          userId: donorRow.id,
          amount: pointsAwarded,
          type: PointTransactionType.EarnDonation,
          donationId: saved.id,
          description: `Donation #${saved.id}`,
        });
      }
      return { id: saved.id, donor: { id: donorRow.id, name: donorRow.name } };
    });

    return { donation: await this.loadDto(id), pointsAwarded, donor };
  }

  // ------------------------------------------------------------------ reads

  async findMine(
    user: AuthUserInfo,
    status: DonationStatus | undefined,
    pagination: Pagination,
  ): Promise<Paged<DonationDto>> {
    const where: FindOptionsWhere<WasteDonation> = { user: { id: user.id } };
    if (status) where.status = status;
    return this.page(where, pagination);
  }

  async findIncoming(
    facility: AuthUserInfo,
    status: DonationStatus | undefined,
    pagination: Pagination,
  ): Promise<Paged<DonationDto>> {
    return this.page(
      {
        facility: { id: facility.id },
        status: status ?? DonationStatus.Pending,
      },
      pagination,
    );
  }

  async findAll(
    status: DonationStatus | undefined,
    pagination: Pagination,
  ): Promise<Paged<DonationDto>> {
    const where: FindOptionsWhere<WasteDonation> = {};
    if (status) where.status = status;
    return this.page(where, pagination);
  }

  async summaryForDonor(
    caller: AuthUserInfo,
    userId: number,
  ): Promise<DonationSummary> {
    if (caller.role !== Roles.Admin && caller.id !== userId) {
      throw new ForbiddenException('You can only view your own donations');
    }
    return this.summary('user', userId);
  }

  async summaryForFacility(
    caller: AuthUserInfo,
    facilityId: number,
  ): Promise<DonationSummary> {
    if (caller.role !== Roles.Admin && caller.id !== facilityId) {
      throw new ForbiddenException(
        'You can only view donations received by your own facility',
      );
    }
    return this.summary('facility', facilityId);
  }

  async findOne(caller: AuthUserInfo, id: number): Promise<DonationDto> {
    const dto = await this.loadDto(id);
    if (
      caller.role !== Roles.Admin &&
      caller.id !== dto.donorId &&
      caller.id !== dto.facilityId
    ) {
      throw new ForbiddenException('You cannot view this donation');
    }
    return dto;
  }

  // ---------------------------------------------------------------- changes

  async update(
    caller: AuthUserInfo,
    id: number,
    dto: UpdateDonationDto,
  ): Promise<DonationDto> {
    await this.dataSource.transaction(async (manager) => {
      const donation = await this.lockDonation(manager, id);
      if (donation.user.id !== caller.id) {
        throw new ForbiddenException('You can only edit your own donations');
      }
      if (donation.status !== DonationStatus.Pending) {
        throw new ConflictException('Only pending donations can be edited');
      }

      const changes: Partial<WasteDonation> = {};
      if (dto.wasteType !== undefined) changes.wasteType = dto.wasteType;
      if (dto.weight !== undefined) changes.weight = dto.weight;
      if (dto.scheduleTime !== undefined) {
        changes.scheduleTime =
          dto.scheduleTime === null
            ? null
            : this.parseFutureDate(dto.scheduleTime);
      }
      if (Object.keys(changes).length > 0) {
        await manager.update(WasteDonation, id, changes);
      }
    });
    return this.loadDto(id);
  }

  /** The receiving facility completes a Pending donation and credits the donor. */
  async complete(
    caller: AuthUserInfo,
    id: number,
    dto: CompleteDonationDto,
  ): Promise<DonationDto> {
    await this.dataSource.transaction(async (manager) => {
      const donation = await this.lockDonation(manager, id);
      if (donation.facility.id !== caller.id) {
        throw new ForbiddenException(
          'Only the receiving facility can complete this donation',
        );
      }
      if (donation.status !== DonationStatus.Pending) {
        throw new ConflictException('Only pending donations can be completed');
      }

      const weight = dto.weight ?? donation.weight;
      const pointsAwarded = calculatePoints(weight, donation.wasteType);

      await manager.update(WasteDonation, id, {
        status: DonationStatus.Completed,
        completedAt: new Date(),
        weight,
        pointsAwarded,
      });

      if (pointsAwarded > 0) {
        await this.ledger.apply(manager, {
          userId: donation.user.id,
          amount: pointsAwarded,
          type: PointTransactionType.EarnDonation,
          donationId: id,
          description: `Donation #${id}`,
        });
      }
    });
    return this.loadDto(id);
  }

  async cancel(caller: AuthUserInfo, id: number): Promise<DonationDto> {
    await this.dataSource.transaction(async (manager) => {
      const donation = await this.lockDonation(manager, id);
      if (donation.user.id !== caller.id && donation.facility.id !== caller.id) {
        throw new ForbiddenException('You cannot cancel this donation');
      }
      if (donation.status !== DonationStatus.Pending) {
        throw new ConflictException('Only pending donations can be canceled');
      }
      await manager.update(WasteDonation, id, {
        status: DonationStatus.Canceled,
      });
    });
    return this.loadDto(id);
  }

  async remove(id: number): Promise<{ deleted: true }> {
    await this.dataSource.transaction(async (manager) => {
      const donation = await this.lockDonation(manager, id);
      if (donation.status === DonationStatus.Completed) {
        throw new ConflictException(
          'Completed donations cannot be deleted (ledger integrity)',
        );
      }
      await manager.delete(WasteDonation, id);
    });
    return { deleted: true };
  }
}
