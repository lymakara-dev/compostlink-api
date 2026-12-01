import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  MAX_WEIGHT_GRAMS,
  MIN_WEIGHT_GRAMS,
} from 'src/points/points.calculator';
import { WasteType } from 'src/points/waste-type.enum';

/** Facility records a donation after scanning the donor's QR code. */
export class RecordDonationDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  qrToken: string;

  @IsEnum(WasteType)
  wasteType: WasteType;

  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false })
  @Min(MIN_WEIGHT_GRAMS)
  @Max(MAX_WEIGHT_GRAMS)
  weight: number;
}
