import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Role } from 'src/auth/decorator/role.decorator';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { AuthUser, AuthUserInfo } from 'src/common/auth-user.decorator';
import { parsePagination } from 'src/common/pagination';
import { Roles } from 'src/users/enum/roles.enum';
import { CompleteDonationDto } from './dto/complete-donation.dto';
import { CreateDonationRequestDto } from './dto/create-donation-request.dto';
import { RecordDonationDto } from './dto/record-donation.dto';
import { UpdateDonationDto } from './dto/update-donation.dto';
import {
  parseDonationStatus,
  WasteDonationsService,
} from './waste_donations.service';
import { ApiBearerAuth } from '@nestjs/swagger';

@ApiBearerAuth()
@Controller('waste-donations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WasteDonationsController {
  constructor(private readonly donations: WasteDonationsService) {}

  @Post()
  @Role(Roles.User)
  create(@AuthUser() user: AuthUserInfo, @Body() body: CreateDonationRequestDto) {
    return this.donations.create(user, {
      facilityId: body.facilityId,
      wasteType: body.wasteType,
      weight: body.weight,
      scheduleTime: body.scheduleTime,
    });
  }

  @Post('record')
  @Role(Roles.Facility)
  record(@AuthUser() user: AuthUserInfo, @Body() body: RecordDonationDto) {
    return this.donations.record(user, {
      qrToken: body.qrToken,
      wasteType: body.wasteType,
      weight: body.weight,
    });
  }

  @Get('mine')
  @Role(Roles.User)
  mine(
    @AuthUser() user: AuthUserInfo,
    @Query('status') status?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.donations.findMine(
      user,
      parseDonationStatus(status),
      parsePagination(limit, offset),
    );
  }

  @Get('incoming')
  @Role(Roles.Facility)
  incoming(
    @AuthUser() user: AuthUserInfo,
    @Query('status') status?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.donations.findIncoming(
      user,
      parseDonationStatus(status),
      parsePagination(limit, offset),
    );
  }

  @Get('user/:userId')
  @Role(Roles.User, Roles.Facility, Roles.Admin)
  forDonor(
    @AuthUser() user: AuthUserInfo,
    @Param('userId', ParseIntPipe) userId: number,
  ) {
    return this.donations.summaryForDonor(user, userId);
  }

  @Get('facility/:facilityId')
  @Role(Roles.User, Roles.Facility, Roles.Admin)
  forFacility(
    @AuthUser() user: AuthUserInfo,
    @Param('facilityId', ParseIntPipe) facilityId: number,
  ) {
    return this.donations.summaryForFacility(user, facilityId);
  }

  @Get()
  @Role(Roles.Admin)
  findAll(
    @Query('status') status?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.donations.findAll(
      parseDonationStatus(status),
      parsePagination(limit, offset),
    );
  }

  @Get(':id')
  @Role(Roles.User, Roles.Facility, Roles.Admin)
  findOne(
    @AuthUser() user: AuthUserInfo,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.donations.findOne(user, id);
  }

  @Patch(':id/complete')
  @Role(Roles.Facility)
  complete(
    @AuthUser() user: AuthUserInfo,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: CompleteDonationDto,
  ) {
    return this.donations.complete(user, id, { weight: body.weight });
  }

  @Patch(':id/cancel')
  @Role(Roles.User, Roles.Facility)
  cancel(
    @AuthUser() user: AuthUserInfo,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.donations.cancel(user, id);
  }

  @Patch(':id')
  @Role(Roles.User)
  update(
    @AuthUser() user: AuthUserInfo,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateDonationDto,
  ) {
    return this.donations.update(user, id, {
      wasteType: body.wasteType,
      weight: body.weight,
      scheduleTime: body.scheduleTime,
    });
  }

  @Delete(':id')
  @Role(Roles.Admin)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.donations.remove(id);
  }
}
