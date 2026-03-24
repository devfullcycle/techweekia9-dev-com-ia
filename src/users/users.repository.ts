import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { User } from './entities/user.entity.js';

@Injectable()
export class UsersRepository {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
  ) {}

  findById(id: string): Promise<User | null> {
    return this.repo.findOne({ where: { id } });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.repo.findOne({ where: { email } });
  }

  findAllWithActiveResetToken(): Promise<User[]> {
    return this.repo
      .createQueryBuilder('user')
      .where('user.resetToken IS NOT NULL')
      .andWhere('user.resetTokenExpiresAt > NOW()')
      .getMany();
  }

  save(user: User): Promise<User> {
    return this.repo.save(user);
  }

  delete(id: string): Promise<void> {
    return this.repo.delete(id).then(() => undefined);
  }
}
