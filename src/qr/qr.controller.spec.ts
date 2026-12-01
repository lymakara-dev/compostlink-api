import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedemptionStatus } from 'src/redemptions/entities/redemption.entity';
import { Roles } from 'src/users/enum/roles.enum';
import { QrController } from './qr.controller';
import { QrTokenService } from './qr-token.service';

const user = { id: 1, role: Roles.User, name: 'Dara', email: 'd@x.io' };

const redemptionRow = (overrides: any = {}) => ({
  id: 5,
  userId: 1,
  rewardId: 9,
  pointSpent: 100,
  status: RedemptionStatus.Active,
  createdAt: new Date('2026-03-01T00:00:00Z'),
  redeemedAt: null,
  user: { id: 1, name: 'Dara', password: 'HASH' },
  reward: {
    id: 9,
    title: 'Tote bag',
    description: 'Cotton',
    imageUrl: 'https://x.io/a.png',
    stockQuantity: 3,
  },
  ...overrides,
});

function setup() {
  const qr = new QrTokenService({
    get: (k: string) => (k === 'JWT_SECRET' ? 'unit-test-secret-123456' : undefined),
  } as unknown as ConfigService);
  const users = { findOne: jest.fn() };
  const redemptions = { findOne: jest.fn() };
  const controller = new QrController(qr, users as any, redemptions as any);
  return { controller, qr, users, redemptions };
}

describe('QrController', () => {
  it('GET donor issues a verifiable donor token for the caller', () => {
    const { controller, qr } = setup();
    const { token, expiresAt } = controller.donor(user);
    expect(qr.verify(token, 'donor').sub).toBe(1);
    expect(new Date(expiresAt).getTime()).toBeGreaterThan(Date.now());
  });

  describe('GET redemption/:id', () => {
    it('issues a token for an owned Active redemption', async () => {
      const { controller, qr, redemptions } = setup();
      redemptions.findOne.mockResolvedValue(redemptionRow());
      const { token } = await controller.redemption(user, 5);
      const payload = qr.verify(token, 'redemption');
      expect(payload.sub).toBe(5);
    });

    it('404, 403 and 409 cases', async () => {
      const { controller, redemptions } = setup();
      redemptions.findOne.mockResolvedValueOnce(null);
      await expect(controller.redemption(user, 5)).rejects.toThrow(
        NotFoundException,
      );
      redemptions.findOne.mockResolvedValueOnce(redemptionRow({ userId: 2 }));
      await expect(controller.redemption(user, 5)).rejects.toThrow(
        ForbiddenException,
      );
      redemptions.findOne.mockResolvedValueOnce(
        redemptionRow({ status: RedemptionStatus.Inactive }),
      );
      await expect(controller.redemption(user, 5)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('POST resolve', () => {
    it('resolves a donor token to id and name only', async () => {
      const { controller, qr, users } = setup();
      users.findOne.mockResolvedValue({ id: 1, name: 'Dara' });
      const result = await controller.resolve({ token: qr.issue('donor', 1).token });
      expect(result).toEqual({ type: 'donor', donor: { id: 1, name: 'Dara' } });
      expect(users.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ select: { id: true, name: true } }),
      );
    });

    it('resolves a redemption token to the contract RedemptionDto', async () => {
      const { controller, qr, redemptions } = setup();
      redemptions.findOne.mockResolvedValue(redemptionRow());
      const result: any = await controller.resolve({
        token: qr.issue('redemption', 5).token,
      });
      expect(result.type).toBe('redemption');
      expect(result.redemption).toEqual({
        id: 5,
        userId: 1,
        userName: 'Dara',
        rewardId: 9,
        pointSpent: 100,
        status: 'Active',
        createdAt: '2026-03-01T00:00:00.000Z',
        redeemedAt: null,
        reward: {
          id: 9,
          title: 'Tote bag',
          description: 'Cotton',
          imageUrl: 'https://x.io/a.png',
        },
      });
      expect(JSON.stringify(result)).not.toMatch(/password|HASH/i);
    });

    it('400 for garbage or expired tokens, 404 when the subject is gone', async () => {
      const { controller, qr, users } = setup();
      await expect(controller.resolve({ token: 'garbage' })).rejects.toThrow(
        BadRequestException,
      );
      const old = qr.issue('donor', 1, new Date('2020-01-01T00:00:00Z')).token;
      await expect(controller.resolve({ token: old })).rejects.toThrow(
        BadRequestException,
      );
      users.findOne.mockResolvedValue(null);
      await expect(
        controller.resolve({ token: qr.issue('donor', 99).token }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
