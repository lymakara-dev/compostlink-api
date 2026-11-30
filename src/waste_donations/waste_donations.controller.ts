import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { WasteDonationsService } from './waste_donations.service';
import { CreateWasteDonationDto } from './dto/create-waste_donation.dto';
import { UpdateWasteDonationDto } from './dto/update-waste_donation.dto';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Role } from 'src/auth/decorator/role.decorator';
import { Roles } from 'src/users/enum/roles.enum';
import { Request } from 'express';

@Controller('waste-donations')
export class WasteDonationsController {
  constructor(private readonly wasteDonationsService: WasteDonationsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Role(Roles.User)
  async create(
    @Body() createWasteDonationDto: CreateWasteDonationDto,
    @Req() req: Request,
  ) {
    if (!req.user) {
      throw new UnauthorizedException('User not authenticated.');
    }

    const userId = req.user['id'];
    createWasteDonationDto.userId = userId;
    return this.wasteDonationsService.create(createWasteDonationDto);
  }

  @Get()
  async findAll() {
    return await this.wasteDonationsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.wasteDonationsService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateWasteDonationDto: UpdateWasteDonationDto,
  ) {
    return this.wasteDonationsService.update(+id, updateWasteDonationDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.wasteDonationsService.remove(+id);
  }
}
