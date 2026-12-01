import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsOptional } from 'class-validator';
import { CreateDropOffLocationDto } from './create-drop-off-location.dto';

export class UpdateDropOffLocationDto extends PartialType(
  CreateDropOffLocationDto,
) {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
