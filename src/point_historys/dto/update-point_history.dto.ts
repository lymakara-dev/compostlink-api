import { PartialType } from '@nestjs/mapped-types';
import { CreatePointHistoryDto } from './create-point_history.dto';

export class UpdatePointHistoryDto extends PartialType(CreatePointHistoryDto) {}
