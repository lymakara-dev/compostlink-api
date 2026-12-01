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
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Role } from 'src/auth/decorator/role.decorator';
import { AuthUser, AuthUserInfo } from 'src/common/auth-user.decorator';
import { Roles } from 'src/users/enum/roles.enum';
import { RewardsService } from './rewards.service';
import { CreateRewardDto } from './dto/create-reward.dto';
import { UpdateRewardDto } from './dto/update-reward.dto';
import { ApiBearerAuth } from '@nestjs/swagger';

@ApiBearerAuth()
@Controller('rewards')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RewardsController {
  constructor(private readonly rewardsService: RewardsService) {}

  @Get()
  @Role(Roles.User, Roles.Facility, Roles.Admin)
  findAll(
    @AuthUser() user: AuthUserInfo,
    @Query('includeInactive') includeInactive?: string,
  ) {
    const include = includeInactive === 'true' && user.role === Roles.Admin;
    return this.rewardsService.findAll(include);
  }

  @Get(':id')
  @Role(Roles.User, Roles.Facility, Roles.Admin)
  findOne(
    @AuthUser() user: AuthUserInfo,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.rewardsService.findOne(id, user.role === Roles.Admin);
  }

  @Post()
  @Role(Roles.Admin)
  create(@Body() dto: CreateRewardDto) {
    return this.rewardsService.create(dto);
  }

  @Patch(':id')
  @Role(Roles.Admin)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateRewardDto) {
    return this.rewardsService.update(id, dto);
  }

  @Delete(':id')
  @Role(Roles.Admin)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.rewardsService.remove(id);
  }
}
