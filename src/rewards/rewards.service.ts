import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { Redemption } from 'src/redemptions/entities/redemption.entity';
import { Reward, RewardStatus } from './entities/reward.entity';
import { CreateRewardDto } from './dto/create-reward.dto';
import { UpdateRewardDto } from './dto/update-reward.dto';

export interface RewardDto {
  id: number;
  title: string;
  description: string;
  imageUrl: string;
  pointRequired: number;
  stockQuantity: number;
  status: RewardStatus;
}

export function toRewardDto(reward: Reward): RewardDto {
  return {
    id: reward.id,
    title: reward.title,
    description: reward.description,
    imageUrl: reward.imageUrl,
    pointRequired: reward.pointRequired,
    stockQuantity: reward.stockQuantity,
    status: reward.status,
  };
}

/**
 * Stock decides between Active and Out of Stock. Inactive is an explicit
 * admin choice and is never changed by stock.
 */
export function resolveRewardStatus(
  requested: RewardStatus,
  stockQuantity: number,
): RewardStatus {
  if (requested === RewardStatus.Inactive) return RewardStatus.Inactive;
  return stockQuantity > 0 ? RewardStatus.Active : RewardStatus.OutOfStock;
}

@Injectable()
export class RewardsService {
  constructor(
    @InjectRepository(Reward) private readonly rewards: Repository<Reward>,
    @InjectRepository(Redemption)
    private readonly redemptions: Repository<Redemption>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(includeInactive: boolean): Promise<RewardDto[]> {
    const rows = await this.rewards.find({
      where: includeInactive
        ? undefined
        : { status: In([RewardStatus.Active, RewardStatus.OutOfStock]) },
      order: { id: 'ASC' },
    });
    return rows.map(toRewardDto);
  }

  async findOne(id: number, isAdmin: boolean): Promise<RewardDto> {
    const reward = await this.rewards.findOne({ where: { id } });
    if (!reward || (reward.status === RewardStatus.Inactive && !isAdmin)) {
      throw new NotFoundException('Reward not found');
    }
    return toRewardDto(reward);
  }

  async create(dto: CreateRewardDto): Promise<RewardDto> {
    const reward = this.rewards.create({
      title: dto.title,
      description: dto.description ?? '',
      imageUrl: dto.imageUrl,
      pointRequired: dto.pointRequired,
      stockQuantity: dto.stockQuantity,
      status: resolveRewardStatus(
        dto.status ?? RewardStatus.Active,
        dto.stockQuantity,
      ),
    });
    return toRewardDto(await this.rewards.save(reward));
  }

  async update(id: number, dto: UpdateRewardDto): Promise<RewardDto> {
    return this.dataSource.transaction(async (manager) => {
      const reward = await manager.findOne(Reward, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!reward) throw new NotFoundException('Reward not found');

      if (dto.title !== undefined) reward.title = dto.title;
      if (dto.description !== undefined) reward.description = dto.description;
      if (dto.imageUrl !== undefined) reward.imageUrl = dto.imageUrl;
      if (dto.pointRequired !== undefined) {
        reward.pointRequired = dto.pointRequired;
      }
      if (dto.stockQuantity !== undefined) {
        reward.stockQuantity = dto.stockQuantity;
      }
      reward.status = resolveRewardStatus(
        dto.status ?? reward.status,
        reward.stockQuantity,
      );

      return toRewardDto(await manager.save(Reward, reward));
    });
  }

  async remove(id: number): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      // Redemption creation locks the reward first, so this check cannot race it.
      const reward = await manager.findOne(Reward, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!reward) throw new NotFoundException('Reward not found');

      const used = await manager.count(Redemption, { where: { rewardId: id } });
      if (used > 0) {
        throw new ConflictException(
          'Reward has redemptions. Set it to Inactive instead of deleting it',
        );
      }
      await manager.delete(Reward, id);
    });
  }
}
