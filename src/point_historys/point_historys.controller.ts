import {
  Controller,
  Get,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Role } from 'src/auth/decorator/role.decorator';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { AuthUser, AuthUserInfo } from 'src/common/auth-user.decorator';
import { parsePagination } from 'src/common/pagination';
import { Roles } from 'src/users/enum/roles.enum';
import { PointHistorysService } from './point_historys.service';
import { ApiBearerAuth } from '@nestjs/swagger';

/** The ledger is append-only: reads only, no create, update or delete. */
@ApiBearerAuth()
@Controller('point-historys')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PointHistorysController {
  constructor(private readonly pointHistorysService: PointHistorysService) {}

  @Get('me')
  me(
    @AuthUser() user: AuthUserInfo,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.pointHistorysService.findMine(
      user.id,
      parsePagination(limit, offset),
    );
  }

  // Legacy: all donations of the caller.
  @Get('user')
  getUser(@AuthUser() user: AuthUserInfo) {
    return this.pointHistorysService.findByUserId(user.id);
  }

  @Get()
  @Role(Roles.Admin)
  findAll(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('userId', new ParseIntPipe({ optional: true })) userId?: number,
  ) {
    return this.pointHistorysService.findAll(
      parsePagination(limit, offset),
      userId,
    );
  }
}
