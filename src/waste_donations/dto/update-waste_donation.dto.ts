import { PartialType } from '@nestjs/mapped-types';
import { CreateWasteDonationDto } from './create-waste_donation.dto';

export class UpdateWasteDonationDto extends PartialType(CreateWasteDonationDto) {}
