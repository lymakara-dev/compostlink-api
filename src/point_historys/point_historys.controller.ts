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
import { PointHistorysService } from './point_historys.service';
import { CreatePointHistoryDto } from './dto/create-point_history.dto';
import { UpdatePointHistoryDto } from './dto/update-point_history.dto';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Request } from 'express';

@Controller('point-historys')
export class PointHistorysController {
  constructor(private readonly pointHistorysService: PointHistorysService) {}

  @Post()
  create(@Body() createPointHistoryDto: CreatePointHistoryDto) {
    return this.pointHistorysService.create(createPointHistoryDto);
  }

  @Get()
  findAll() {
    return this.pointHistorysService.findAll();
  }

  // Query all point history of a user
  @Get('user')
  @UseGuards(JwtAuthGuard)
  getUser(@Req() req: Request) {
    if (!req.user) {
      throw new UnauthorizedException('User not authenticated.');
    }
    const userId = req.user['id'];
    const userRole = req.user['role'];

    const allMyPointHistory = this.pointHistorysService.findByUserId(userId);
    return allMyPointHistory;
  }

  // @Get(':id')
  // findOne(@Param('id') id: string) {
  //   return this.pointHistorysService.findOne(+id);
  // }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updatePointHistoryDto: UpdatePointHistoryDto,
  ) {
    return this.pointHistorysService.update(+id, updatePointHistoryDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.pointHistorysService.remove(+id);
  }
}
