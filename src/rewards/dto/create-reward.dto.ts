import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { RewardStatus } from '../entities/reward.entity';

export class CreateRewardDto {
  @IsString()
  @Length(1, 100)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsString()
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  imageUrl: string;

  @IsInt()
  @Min(1)
  @Max(1_000_000)
  pointRequired: number;

  @IsInt()
  @Min(0)
  @Max(1_000_000)
  stockQuantity: number;

  @IsOptional()
  @IsEnum(RewardStatus)
  status?: RewardStatus;
}
