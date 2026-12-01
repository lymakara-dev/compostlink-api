import { WasteDonation } from 'src/waste_donations/entities/waste_donation.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Roles } from '../enum/roles.enum';

@Entity()
class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 255 })
  password: string;

  @Column({ type: 'enum', enum: Roles })
  role: Roles;

  @Column({ type: 'varchar', unique: true, nullable: true })
  qrCode: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  location?: string;

  @Column({ type: 'int', default: 0 })
  totalPoint: number;

  @Column('text', { array: true, default: () => `'{}'` })
  badges: string[];

  @CreateDateColumn()
  createAt: Date;

  @UpdateDateColumn()
  updateAt: Date;

  // One donor can make many waste donations
  @OneToMany(() => WasteDonation, (donation) => donation.user, {
    cascade: true,
  })
  donationsMade: WasteDonation[];

  // One facility can receive many donations
  @OneToMany(() => WasteDonation, (donation) => donation.facility, {
    cascade: true,
  })
  donationsReceived: WasteDonation[];
}

export default User;
