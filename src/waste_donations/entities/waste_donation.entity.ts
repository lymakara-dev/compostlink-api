import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import User from 'src/users/entities/user.entity';
import { DonationStatus } from '../enums/donation-status.enum';
import { numericTransformer } from 'src/common/numeric.transformer';

@Entity()
@Index(['facility', 'status'])
@Index(['user', 'status'])
export class WasteDonation {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  wasteType: string;

  /** Grams, 2 decimal places. */
  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numericTransformer,
  })
  weight: number;

  @Column({ type: 'timestamp', nullable: true })
  scheduleTime: Date | null;

  @Column({
    type: 'enum',
    enum: DonationStatus,
    default: DonationStatus.Pending,
  })
  status: DonationStatus;

  /** 0 until the donation is Completed. */
  @Column({ type: 'int', default: 0 })
  pointsAwarded: number;

  @CreateDateColumn()
  donatedAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  completedAt: Date | null;

  @UpdateDateColumn()
  updatedAt: Date;

  @ManyToOne(() => User, (user) => user.donationsMade, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'userId' })
  user: User;

  @ManyToOne(() => User, (user) => user.donationsReceived, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'facilityId' })
  facility: User;
}
