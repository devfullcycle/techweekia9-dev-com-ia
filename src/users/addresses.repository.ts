import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Address } from './entities/address.entity.js';

@Injectable()
export class AddressesRepository {
  constructor(
    @InjectRepository(Address)
    private readonly repo: Repository<Address>,
  ) {}

  findByUserId(userId: string): Promise<Address[]> {
    return this.repo.find({ where: { user: { id: userId } } });
  }

  findById(id: string): Promise<Address | null> {
    return this.repo.findOne({ where: { id }, relations: { user: true } });
  }

  findDefaultByUserId(userId: string): Promise<Address | null> {
    return this.repo.findOne({
      where: { user: { id: userId }, isDefault: true },
    });
  }

  save(address: Address): Promise<Address> {
    return this.repo.save(address);
  }

  delete(id: string): Promise<void> {
    return this.repo.delete(id).then(() => undefined);
  }

  async clearDefaultForUser(userId: string): Promise<void> {
    await this.repo.update(
      { user: { id: userId }, isDefault: true },
      { isDefault: false },
    );
  }
}
