import User from 'src/users/entities/user.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { DonationStatus } from '../enums/donation-status.enum';
import { on } from 'events';

@Entity()
export class WasteDonation {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  wasteType: string;

  @Column()
  weight: number;

  @Column({ type: 'timestamp', nullable: true })
  scheduleTime: Date | null;

  @Column({
    type: 'enum',
    enum: DonationStatus,
    default: DonationStatus.Pending,
  })
  status: DonationStatus;

  @Column({ nullable: true })
  pointsAwarded: number;

  @CreateDateColumn()
  donatedAt: Date;

  @CreateDateColumn()
  updatedAt: Date;

  @ManyToOne(() => User, (user) => user.donationsMade, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  user: User;

  @ManyToOne(() => User, (user) => user.donationsReceived, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  facility: User;
}
