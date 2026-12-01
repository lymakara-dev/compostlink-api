import {
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsString, MaxLength } from 'class-validator';
import { Repository } from 'typeorm';
import { Role } from 'src/auth/decorator/role.decorator';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { AuthUser, AuthUserInfo } from 'src/common/auth-user.decorator';
import {
  Redemption,
  RedemptionStatus,
} from 'src/redemptions/entities/redemption.entity';
import User from 'src/users/entities/user.entity';
import { Roles } from 'src/users/enum/roles.enum';
import { toQrRedemptionDto } from './qr-redemption.mapper';
import { QrTokenService } from './qr-token.service';
import { ApiBearerAuth } from '@nestjs/swagger';

export class ResolveQrDto {
  @IsString()
  @MaxLength(512)
  token: string;
}

@ApiBearerAuth()
@Controller('qr')
@UseGuards(JwtAuthGuard, RolesGuard)
export class QrController {
  constructor(
    private readonly qrTokens: QrTokenService,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Redemption)
    private readonly redemptions: Repository<Redemption>,
  ) {}

  /** Fresh signed token that identifies the calling donor. */
  @Get('donor')
  @Role(Roles.User)
  donor(@AuthUser() user: AuthUserInfo) {
    return this.qrTokens.issue('donor', user.id);
  }

  /** Fresh signed ticket token for an unclaimed redemption the caller owns. */
  @Get('redemption/:id')
  @Role(Roles.User)
  async redemption(
    @AuthUser() user: AuthUserInfo,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const redemption = await this.redemptions.findOne({ where: { id } });
    if (!redemption) throw new NotFoundException(`Redemption ${id} not found`);
    if (redemption.userId !== user.id) {
      throw new ForbiddenException('This redemption is not yours');
    }
    if (redemption.status !== RedemptionStatus.Active) {
      throw new ConflictException('This redemption was already claimed');
    }
    return this.qrTokens.issue('redemption', redemption.id);
  }

  /** Facility looks up what a scanned token refers to. Consumes nothing. */
  @Post('resolve')
  @Role(Roles.Facility)
  async resolve(@Body() body: ResolveQrDto) {
    const payload = this.qrTokens.verify(body.token);

    if (payload.t === 'donor') {
      const donor = await this.users.findOne({
        where: { id: payload.sub, role: Roles.User },
        select: { id: true, name: true },
      });
      if (!donor) throw new NotFoundException('Donor not found');
      return {
        type: 'donor' as const,
        donor: { id: donor.id, name: donor.name },
      };
    }

    const redemption = await this.redemptions.findOne({
      where: { id: payload.sub },
      relations: { user: true, reward: true },
      select: {
        id: true,
        userId: true,
        rewardId: true,
        pointSpent: true,
        status: true,
        createdAt: true,
        redeemedAt: true,
        user: { id: true, name: true },
        reward: { id: true, title: true, description: true, imageUrl: true },
      },
    });
    if (!redemption) throw new NotFoundException('Redemption not found');
    return {
      type: 'redemption' as const,
      redemption: toQrRedemptionDto(redemption),
    };
  }
}
