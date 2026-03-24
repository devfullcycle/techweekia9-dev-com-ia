import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AddressLabel } from '../enums/address-label.enum.js';
import { User } from './user.entity.js';

@Entity('addresses')
export class Address {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 10 })
  zip: string;

  @Column({ length: 200 })
  street: string;

  @Column({ length: 20 })
  number: string;

  @Column({ length: 100, nullable: true, type: 'varchar' })
  complement: string | null;

  @Column({ length: 100 })
  neighborhood: string;

  @Column({ length: 100 })
  city: string;

  @Column({ length: 2 })
  state: string;

  @Column({ type: 'enum', enum: AddressLabel, default: AddressLabel.HOME })
  label: AddressLabel;

  @Column({ default: false, name: 'is_default' })
  isDefault: boolean;

  @ManyToOne(() => User, (user) => user.addresses, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
