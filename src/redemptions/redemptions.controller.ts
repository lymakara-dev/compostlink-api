import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Role } from 'src/auth/decorator/role.decorator';
import { AuthUser, AuthUserInfo } from 'src/common/auth-user.decorator';
import { Roles } from 'src/users/enum/roles.enum';
import { RedemptionsService } from './redemptions.service';
import { CreateRedemptionDto } from './dto/create-redemption.dto';
import { ConfirmRedemptionDto } from './dto/confirm-redemption.dto';
import { ApiBearerAuth } from '@nestjs/swagger';

@ApiBearerAuth()
@Controller('redemptions')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RedemptionsController {
  constructor(private readonly redemptionsService: RedemptionsService) {}

  @Post()
  @Role(Roles.User)
  create(@AuthUser() user: AuthUserInfo, @Body() dto: CreateRedemptionDto) {
    return this.redemptionsService.create(user, dto.rewardId);
  }

  @Get()
  @Role(Roles.User, Roles.Facility, Roles.Admin)
  findAll(@AuthUser() user: AuthUserInfo) {
    return this.redemptionsService.findAll(user);
  }

  @Patch('confirm')
  @Role(Roles.Facility)
  confirm(@AuthUser() user: AuthUserInfo, @Body() dto: ConfirmRedemptionDto) {
    return this.redemptionsService.confirm(user, dto.qrToken);
  }

  @Get(':id')
  @Role(Roles.User, Roles.Facility, Roles.Admin)
  findOne(
    @AuthUser() user: AuthUserInfo,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.redemptionsService.findOne(user, id);
  }
}
