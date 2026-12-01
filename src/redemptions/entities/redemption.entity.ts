import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import User from 'src/users/entities/user.entity';
import { Reward } from 'src/rewards/entities/reward.entity';

/** Active = unclaimed ticket, Inactive = claimed by a facility. */
export enum RedemptionStatus {
  Active = 'Active',
  Inactive = 'Inactive',
}

@Entity()
export class Redemption {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column()
  rewardId: number;

  @ManyToOne(() => Reward, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'rewardId' })
  reward: Reward;

  @Column({ type: 'int' })
  pointSpent: number;

  @Column({
    type: 'enum',
    enum: RedemptionStatus,
    default: RedemptionStatus.Active,
  })
  status: RedemptionStatus;

  @Column({ type: 'int', nullable: true })
  confirmedById: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'confirmedById' })
  confirmedBy: User | null;

  @CreateDateColumn()
  createdAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  redeemedAt: Date | null;
}
