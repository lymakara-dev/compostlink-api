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

/** Expects `user` and `reward` to be loaded. Never exposes user fields except the name. */
export function toRedemptionDto(redemption: Redemption): RedemptionDto {
  return {
    id: redemption.id,
    userId: redemption.userId,
    userName: redemption.user?.name ?? '',
    rewardId: redemption.rewardId,
    pointSpent: redemption.pointSpent,
    status: redemption.status,
    createdAt: new Date(redemption.createdAt).toISOString(),
    redeemedAt: redemption.redeemedAt
      ? new Date(redemption.redeemedAt).toISOString()
      : null,
    reward: {
      id: redemption.reward.id,
      title: redemption.reward.title,
      description: redemption.reward.description,
      imageUrl: redemption.reward.imageUrl,
    },
  };
}
