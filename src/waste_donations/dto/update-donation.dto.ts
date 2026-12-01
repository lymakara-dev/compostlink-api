import { IsEnum, IsISO8601, IsNumber, IsOptional, Max, Min } from 'class-validator';
import {
  MAX_WEIGHT_GRAMS,
  MIN_WEIGHT_GRAMS,
} from 'src/points/points.calculator';
import { WasteType } from 'src/points/waste-type.enum';

/** Donor edit of a Pending donation. `scheduleTime: null` clears the schedule. */
export class UpdateDonationDto {
  @IsOptional()
  @IsEnum(WasteType)
  wasteType?: WasteType;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(MIN_WEIGHT_GRAMS)
  @Max(MAX_WEIGHT_GRAMS)
  weight?: number;

  @IsOptional()
  @IsISO8601({ strict: true })
  scheduleTime?: string | null;
}
