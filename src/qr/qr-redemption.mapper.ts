import {
  Redemption,
  RedemptionStatus,
} from 'src/redemptions/entities/redemption.entity';

export interface QrRedemptionDto {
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

/** Local copy of the contract RedemptionDto mapping. Picks fields explicitly, never the user's password. */
export function toQrRedemptionDto(redemption: Redemption): QrRedemptionDto {
  return {
    id: redemption.id,
    userId: redemption.userId,
    userName: redemption.user.name,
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
