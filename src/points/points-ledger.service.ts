import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import User from 'src/users/entities/user.entity';
import {
  PointTransaction,
  PointTransactionType,
} from './entities/point-transaction.entity';

export interface ApplyPointsInput {
  userId: number;
  /** Signed amount. Positive earns, negative spends. */
  amount: number;
  type: PointTransactionType;
  donationId?: number;
  redemptionId?: number;
  description?: string;
}

/**
 * The only code allowed to change `User.totalPoint`.
 * Always call inside `dataSource.transaction(...)` and pass the transaction manager.
 * Lock order: lock the donation, redemption or reward row first, then call this.
 */
@Injectable()
export class PointsLedgerService {
  async apply(
    manager: EntityManager,
    input: ApplyPointsInput,
  ): Promise<PointTransaction> {
    if (!Number.isInteger(input.amount) || input.amount === 0) {
      throw new BadRequestException('Point amount must be a non-zero integer');
    }

    const user = await manager.findOne(User, {
      where: { id: input.userId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!user) {
      throw new NotFoundException(`User ${input.userId} not found`);
    }

    const balanceAfter = user.totalPoint + input.amount;
    if (balanceAfter < 0) {
      throw new BadRequestException('Insufficient points');
    }

    await manager.update(User, user.id, { totalPoint: balanceAfter });

    const row = manager.create(PointTransaction, {
      userId: user.id,
      amount: input.amount,
      type: input.type,
      description: input.description ?? null,
      balanceAfter,
      donationId: input.donationId ?? null,
      redemptionId: input.redemptionId ?? null,
    });
    return manager.save(PointTransaction, row);
  }
}
