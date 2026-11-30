import {
  IsDate,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { DonationStatus } from '../enums/donation-status.enum';

export class CreateWasteDonationDto {
  @IsString()
  wasteType: string;

  @IsNumber()
  weight: number;

  @IsDate()
  @IsOptional()
  scheduleTime: Date;

  @IsEnum(DonationStatus)
  @IsOptional()
  status: DonationStatus;

  @IsNumber()
  pointsAwarded: number;

  @IsNumber()
  @IsOptional()
  userId: number;

  @IsNotEmpty()
  @IsNumber()
  facilityId: number;
}
