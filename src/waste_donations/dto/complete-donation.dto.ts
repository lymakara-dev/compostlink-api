import { IsNumber, IsOptional, Max, Min } from 'class-validator';
import {
  MAX_WEIGHT_GRAMS,
  MIN_WEIGHT_GRAMS,
} from 'src/points/points.calculator';

export class CompleteDonationDto {
  /** Final measured weight in grams. Defaults to the requested weight. */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false })
  @Min(MIN_WEIGHT_GRAMS)
  @Max(MAX_WEIGHT_GRAMS)
  weight?: number;
}
