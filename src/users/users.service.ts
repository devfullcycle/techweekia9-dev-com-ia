import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { Injectable } from '@nestjs/common';
import { ConflictException } from '../common/exceptions/conflict.exception.js';
import { NotFoundException } from '../common/exceptions/not-found.exception.js';
import { DomainValidationException } from '../common/exceptions/validation.exception.js';
import { AddressesRepository } from './addresses.repository.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { CreateAddressDto } from './dto/create-address.dto.js';
import { UpdateAddressDto } from './dto/update-address.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { Address } from './entities/address.entity.js';
import { User } from './entities/user.entity.js';
import { UsersRepository } from './users.repository.js';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class UsersService {
  constructor(
    private readonly usersRepo: UsersRepository,
    private readonly addressesRepo: AddressesRepository,
  ) {}

  /** For auth use only — returns user with hashed password */
  findByEmail(email: string): Promise<User | null> {
    return this.usersRepo.findByEmail(email);
  }

  async findById(id: string): Promise<User> {
    const user = await this.usersRepo.findById(id);
    if (!user) throw new NotFoundException('User', id);
    return user;
  }

  async createUser(
    name: string,
    email: string,
    password: string,
  ): Promise<User> {
    const existing = await this.usersRepo.findByEmail(email);
    if (existing)
      throw new ConflictException(`Email '${email}' already in use`);

    const user = new User();
    user.name = name;
    user.email = email;
    user.password = await bcrypt.hash(password, BCRYPT_ROUNDS);
    user.phone = null;
    user.resetToken = null;
    user.resetTokenExpiresAt = null;

    return this.usersRepo.save(user);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<User> {
    const user = await this.findById(userId);

    if (dto.email !== undefined && dto.email !== user.email) {
      const existing = await this.usersRepo.findByEmail(dto.email);
      if (existing)
        throw new ConflictException(`Email '${dto.email}' already in use`);
      user.email = dto.email;
    }

    if (dto.name !== undefined) user.name = dto.name;
    if (dto.phone !== undefined) user.phone = dto.phone;

    return this.usersRepo.save(user);
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.findById(userId);
    const valid = await bcrypt.compare(dto.currentPassword, user.password);
    if (!valid)
      throw new DomainValidationException('Current password is incorrect');

    user.password = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    await this.usersRepo.save(user);
  }

  async generatePasswordResetToken(
    email: string,
  ): Promise<{ email: string; rawToken: string } | null> {
    const user = await this.usersRepo.findByEmail(email);
    if (!user) return null; // silent — do not leak email existence

    const rawToken = crypto.randomBytes(32).toString('hex');
    user.resetToken = await bcrypt.hash(rawToken, BCRYPT_ROUNDS);
    user.resetTokenExpiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1h
    await this.usersRepo.save(user);
    return { email: user.email, rawToken };
  }

  async resetPassword(rawToken: string, newPassword: string): Promise<void> {
    const candidates = await this.usersRepo.findAllWithActiveResetToken();

    let matched: User | null = null;
    for (const candidate of candidates) {
      const ok = await bcrypt.compare(rawToken, candidate.resetToken!);
      if (ok) {
        matched = candidate;
        break;
      }
    }

    if (!matched)
      throw new DomainValidationException('Invalid or expired reset token');

    matched.password = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    matched.resetToken = null;
    matched.resetTokenExpiresAt = null;
    await this.usersRepo.save(matched);
  }

  getAddresses(userId: string): Promise<Address[]> {
    return this.addressesRepo.findByUserId(userId);
  }

  async createAddress(userId: string, dto: CreateAddressDto): Promise<Address> {
    const user = await this.findById(userId);

    const address = new Address();
    address.user = user;
    address.zip = dto.zip;
    address.street = dto.street;
    address.number = dto.number;
    address.complement = dto.complement ?? null;
    address.neighborhood = dto.neighborhood;
    address.city = dto.city;
    address.state = dto.state;
    if (dto.label !== undefined) address.label = dto.label;
    address.isDefault = false;

    return this.addressesRepo.save(address);
  }

  async updateAddress(
    userId: string,
    addressId: string,
    dto: UpdateAddressDto,
  ): Promise<Address> {
    const address = await this.findOwnedAddress(userId, addressId);

    if (dto.zip !== undefined) address.zip = dto.zip;
    if (dto.street !== undefined) address.street = dto.street;
    if (dto.number !== undefined) address.number = dto.number;
    if (dto.complement !== undefined) address.complement = dto.complement;
    if (dto.neighborhood !== undefined) address.neighborhood = dto.neighborhood;
    if (dto.city !== undefined) address.city = dto.city;
    if (dto.state !== undefined) address.state = dto.state;
    if (dto.label !== undefined) address.label = dto.label;

    return this.addressesRepo.save(address);
  }

  async deleteAddress(userId: string, addressId: string): Promise<void> {
    await this.findOwnedAddress(userId, addressId);
    await this.addressesRepo.delete(addressId);
  }

  async setDefaultAddress(userId: string, addressId: string): Promise<Address> {
    const address = await this.findOwnedAddress(userId, addressId);

    await this.addressesRepo.clearDefaultForUser(userId);
    address.isDefault = true;
    return this.addressesRepo.save(address);
  }

  private async findOwnedAddress(
    userId: string,
    addressId: string,
  ): Promise<Address> {
    const address = await this.addressesRepo.findById(addressId);
    if (!address || address.user.id !== userId) {
      throw new NotFoundException('Address', addressId);
    }
    return address;
  }
}
