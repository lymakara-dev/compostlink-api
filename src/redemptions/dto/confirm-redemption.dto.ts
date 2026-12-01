import { IsString, Length } from 'class-validator';

export class ConfirmRedemptionDto {
  @IsString()
  @Length(1, 512)
  qrToken: string;
}
