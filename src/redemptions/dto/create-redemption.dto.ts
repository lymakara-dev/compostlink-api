import { IsInt, Min } from 'class-validator';

export class CreateRedemptionDto {
  @IsInt()
  @Min(1)
  rewardId: number;
}
