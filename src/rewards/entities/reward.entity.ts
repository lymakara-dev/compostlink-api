import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum RewardStatus {
  Active = 'Active',
  Inactive = 'Inactive',
  OutOfStock = 'Out of Stock',
}

@Entity()
export class Reward {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  title: string;

  @Column({ type: 'varchar', length: 500, default: '' })
  description: string;

  @Column({ type: 'varchar', length: 500 })
  imageUrl: string;

  @Column({ type: 'int' })
  pointRequired: number;

  @Column({ type: 'int', default: 0 })
  stockQuantity: number;

  @Column({ type: 'enum', enum: RewardStatus, default: RewardStatus.Active })
  status: RewardStatus;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
