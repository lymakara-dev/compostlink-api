import { Reward, RewardStatus } from './entities/reward.entity';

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

/** Out of Stock mirrors stock 0. Inactive is an admin decision and is kept. */
export function normalizeRewardStatus(
  status: RewardStatus,
  stockQuantity: number,
): RewardStatus {
  if (status === RewardStatus.Inactive) return RewardStatus.Inactive;
  return stockQuantity > 0 ? RewardStatus.Active : RewardStatus.OutOfStock;
}
