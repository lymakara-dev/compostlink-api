import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseFloatPipe,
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
import { DropOffLocationsService } from './drop_off_locations.service';
import { CreateDropOffLocationDto } from './dto/create-drop-off-location.dto';
import { UpdateDropOffLocationDto } from './dto/update-drop-off-location.dto';
import { ApiBearerAuth } from '@nestjs/swagger';

@ApiBearerAuth()
@Controller('drop-off-locations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DropOffLocationsController {
  constructor(private readonly locationsService: DropOffLocationsService) {}

  @Get()
  @Role(Roles.User, Roles.Facility, Roles.Admin)
  findActive(
    @Query('lat', new ParseFloatPipe({ optional: true })) lat?: number,
    @Query('lng', new ParseFloatPipe({ optional: true })) lng?: number,
  ) {
    return this.locationsService.findActive(lat, lng);
  }

  @Get('mine')
  @Role(Roles.Facility)
  findMine(@AuthUser() user: AuthUserInfo) {
    return this.locationsService.findMine(user);
  }

  @Get(':id')
  @Role(Roles.User, Roles.Facility, Roles.Admin)
  findOne(
    @AuthUser() user: AuthUserInfo,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.locationsService.findOne(user, id);
  }

  @Post()
  @Role(Roles.Facility)
  create(
    @AuthUser() user: AuthUserInfo,
    @Body() dto: CreateDropOffLocationDto,
  ) {
    return this.locationsService.create(user, dto);
  }

  @Patch(':id')
  @Role(Roles.Facility, Roles.Admin)
  update(
    @AuthUser() user: AuthUserInfo,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateDropOffLocationDto,
  ) {
    return this.locationsService.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @Role(Roles.Facility, Roles.Admin)
  remove(
    @AuthUser() user: AuthUserInfo,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.locationsService.remove(user, id);
  }
}
