import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  Max,
  Min,
} from 'class-validator';
import {
  MAX_WEIGHT_GRAMS,
  MIN_WEIGHT_GRAMS,
} from 'src/points/points.calculator';
import { WasteType } from 'src/points/waste-type.enum';

/** Donor request. Status, points and donor id are never accepted from the client. */
export class CreateDonationRequestDto {
  @IsInt()
  @Min(1)
  facilityId: number;

  @IsEnum(WasteType)
  wasteType: WasteType;

  /** Grams. */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(MIN_WEIGHT_GRAMS)
  @Max(MAX_WEIGHT_GRAMS)
  weight: number;

  @IsOptional()
  @IsISO8601({ strict: true })
  scheduleTime?: string;
}
