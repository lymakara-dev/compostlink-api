import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuthUserInfo } from 'src/common/auth-user.decorator';
import { PointsLedgerService } from 'src/points/points-ledger.service';
import { PointTransactionType } from 'src/points/entities/point-transaction.entity';
import { QrTokenService } from 'src/qr/qr-token.service';
import { Reward, RewardStatus } from 'src/rewards/entities/reward.entity';
import { Roles } from 'src/users/enum/roles.enum';
import { Redemption, RedemptionStatus } from './entities/redemption.entity';

export interface RedemptionDto {
  id: number;
  userId: number;
  userName: string;
  rewardId: number;
  pointSpent: number;
  status: RedemptionStatus;
  createdAt: string;
  redeemedAt: string | null;
  reward: { id: number; title: string; description: string; imageUrl: string };
}

/** Expects `user` and `reward` relations to be loaded. */
export function toRedemptionDto(redemption: Redemption): RedemptionDto {
  return {
    id: redemption.id,
    userId: redemption.userId,
    userName: redemption.user.name,
    rewardId: redemption.rewardId,
    pointSpent: redemption.pointSpent,
    status: redemption.status,
    createdAt: redemption.createdAt.toISOString(),
    redeemedAt: redemption.redeemedAt
      ? redemption.redeemedAt.toISOString()
      : null,
    reward: {
      id: redemption.reward.id,
      title: redemption.reward.title,
      description: redemption.reward.description,
      imageUrl: redemption.reward.imageUrl,
    },
  };
}

const LIST_LIMIT = 200;

@Injectable()
export class RedemptionsService {
  constructor(
    @InjectRepository(Redemption)
    private readonly redemptions: Repository<Redemption>,
    private readonly dataSource: DataSource,
    private readonly ledger: PointsLedgerService,
    private readonly qrTokens: QrTokenService,
  ) {}

  /** Lock order: reward, then the user row (inside the ledger). */
  async create(
    caller: AuthUserInfo,
    rewardId: number,
  ): Promise<{ redemption: RedemptionDto; balance: number }> {
    return this.dataSource.transaction(async (manager) => {
      const reward = await manager.findOne(Reward, {
        where: { id: rewardId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!reward) throw new NotFoundException('Reward not found');
      if (reward.status !== RewardStatus.Active || reward.stockQuantity <= 0) {
        throw new ConflictException('Reward is not available');
      }

      const saved = await manager.save(
        Redemption,
        manager.create(Redemption, {
          userId: caller.id,
          rewardId: reward.id,
          pointSpent: reward.pointRequired,
          status: RedemptionStatus.Active,
          confirmedById: null,
          redeemedAt: null,
        }),
      );

      const tx = await this.ledger.apply(manager, {
        userId: caller.id,
        amount: -reward.pointRequired,
        type: PointTransactionType.RedeemReward,
        redemptionId: saved.id,
        description: `Redeemed ${reward.title}`,
      });

      reward.stockQuantity -= 1;
      if (reward.stockQuantity === 0) reward.status = RewardStatus.OutOfStock;
      await manager.update(Reward, reward.id, {
        stockQuantity: reward.stockQuantity,
        status: reward.status,
      });

      saved.reward = reward;
      saved.user = { name: caller.name } as Redemption['user'];
      return { redemption: toRedemptionDto(saved), balance: tx.balanceAfter };
    });
  }

  async findAll(caller: AuthUserInfo): Promise<RedemptionDto[]> {
    let where: Record<string, number> | undefined;
    if (caller.role === Roles.User) where = { userId: caller.id };
    else if (caller.role === Roles.Facility)
      where = { confirmedById: caller.id };

    const rows = await this.redemptions.find({
      where,
      relations: { user: true, reward: true },
      order: { createdAt: 'DESC', id: 'DESC' },
      take: LIST_LIMIT,
    });
    return rows.map(toRedemptionDto);
  }

  async findOne(caller: AuthUserInfo, id: number): Promise<RedemptionDto> {
    const row = await this.redemptions.findOne({
      where: { id },
      relations: { user: true, reward: true },
    });
    if (!row) throw new NotFoundException('Redemption not found');

    const allowed =
      caller.role === Roles.Admin ||
      row.userId === caller.id ||
      row.confirmedById === caller.id;
    if (!allowed) throw new ForbiddenException('Not allowed');
    return toRedemptionDto(row);
  }

  async confirm(caller: AuthUserInfo, qrToken: string): Promise<RedemptionDto> {
    const payload = this.qrTokens.verify(qrToken, 'redemption');

    await this.dataSource.transaction(async (manager) => {
      const row = await manager.findOne(Redemption, {
        where: { id: payload.sub },
        lock: { mode: 'pessimistic_write' },
      });
      if (!row) throw new NotFoundException('Redemption not found');
      if (row.status !== RedemptionStatus.Active) {
        throw new ConflictException('Redemption already claimed');
      }
      await manager.update(Redemption, row.id, {
        status: RedemptionStatus.Inactive,
        redeemedAt: new Date(),
        confirmedById: caller.id,
      });
    });

    return this.findOne(caller, payload.sub);
  }
}
