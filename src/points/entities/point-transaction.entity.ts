import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import User from 'src/users/entities/user.entity';

export enum PointTransactionType {
  EarnDonation = 'EARN_DONATION',
  RedeemReward = 'REDEEM_REWARD',
  Adjustment = 'ADJUSTMENT',
}

/** Append-only ledger row. Never update or delete rows. */
@Entity()
@Index(['userId', 'createdAt'])
export class PointTransaction {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  /** Signed: positive earns, negative spends. */
  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'enum', enum: PointTransactionType })
  type: PointTransactionType;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  @Column({ type: 'int' })
  balanceAfter: number;

  @Column({ type: 'int', nullable: true })
  donationId: number | null;

  @Column({ type: 'int', nullable: true })
  redemptionId: number | null;

  @CreateDateColumn()
  createdAt: Date;
}
