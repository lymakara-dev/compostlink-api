import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { Paged, Pagination } from 'src/common/pagination';
import {
  PointTransaction,
  PointTransactionType,
} from 'src/points/entities/point-transaction.entity';
import User from 'src/users/entities/user.entity';
import { WasteDonation } from 'src/waste_donations/entities/waste_donation.entity';

export interface PointTransactionDto {
  id: number;
  amount: number;
  type: PointTransactionType;
  description: string | null;
  balanceAfter: number;
  donationId: number | null;
  redemptionId: number | null;
  createdAt: string;
}

export interface PointHistoryPage {
  balance: number;
  total: number;
  items: PointTransactionDto[];
}

export function toPointTransactionDto(row: PointTransaction): PointTransactionDto {
  return {
    id: row.id,
    amount: row.amount,
    type: row.type,
    description: row.description,
    balanceAfter: row.balanceAfter,
    donationId: row.donationId,
    redemptionId: row.redemptionId,
    createdAt: new Date(row.createdAt).toISOString(),
  };
}

@Injectable()
export class PointHistorysService {
  constructor(
    @InjectRepository(PointTransaction)
    private readonly transactions: Repository<PointTransaction>,

    @InjectRepository(WasteDonation)
    private readonly wasteDonationRepository: Repository<WasteDonation>,

    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  /** Ledger of the caller, newest first, with the current balance. */
  async findMine(
    userId: number,
    { limit, offset }: Pagination,
  ): Promise<PointHistoryPage> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      select: { id: true, totalPoint: true },
    });
    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    }

    const [rows, total] = await this.transactions.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC', id: 'DESC' },
      take: limit,
      skip: offset,
    });
    return {
      balance: user.totalPoint,
      total,
      items: rows.map(toPointTransactionDto),
    };
  }

  /** Admin view of the whole ledger, optionally for one user. */
  async findAll(
    { limit, offset }: Pagination,
    userId?: number,
  ): Promise<Paged<PointTransactionDto & { userId: number }>> {
    const where: FindOptionsWhere<PointTransaction> = {};
    if (userId !== undefined) where.userId = userId;

    const [rows, total] = await this.transactions.findAndCount({
      where,
      order: { createdAt: 'DESC', id: 'DESC' },
      take: limit,
      skip: offset,
    });
    return {
      total,
      items: rows.map((row) => ({
        ...toPointTransactionDto(row),
        userId: row.userId,
      })),
    };
  }

  /** Legacy shape used by existing clients. Keep unchanged. */
  async findByUserId(userId: number) {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    }

    const donations = await this.wasteDonationRepository.find({
      where: { user: { id: userId } },
      relations: ['user', 'facility'],
    });

    const customizedDonations = donations.map((donation) => ({
      id: donation.id,
      wasteType: donation.wasteType,
      weight: donation.weight,
      status: donation.status,
      pointsAwarded: donation.pointsAwarded,
      donatedAt: donation.donatedAt,
      facilityName: donation.facility.name,
    }));

    return {
      userId: user.id,
      userName: user.name,
      donations: customizedDonations,
    };
  }
}
