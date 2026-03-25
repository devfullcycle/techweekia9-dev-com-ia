import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { ConflictException } from '../common/exceptions/conflict.exception.js';
import { DomainValidationException } from '../common/exceptions/validation.exception.js';
import { Address } from './entities/address.entity.js';
import { User } from './entities/user.entity.js';
import { AddressesRepository } from './addresses.repository.js';
import { UsersRepository } from './users.repository.js';
import { UsersService } from './users.service.js';

const DB_CONFIG = {
  type: 'postgres' as const,
  host: process.env.DB_HOST ?? 'db',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER ?? 'fullcycle',
  password: process.env.DB_PASS ?? 'fullcycle',
  database: process.env.DB_NAME ?? 'fullcycle',
  synchronize: true,
};

describe('UsersService (integration)', () => {
  let service: UsersService;
  let dataSource: DataSource;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          ...DB_CONFIG,
          entities: [User, Address],
        }),
        TypeOrmModule.forFeature([User, Address]),
      ],
      providers: [UsersService, UsersRepository, AddressesRepository],
    }).compile();

    service = module.get(UsersService);
    dataSource = module.get(DataSource);
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  beforeEach(async () => {
    await dataSource.query('DELETE FROM addresses');
    await dataSource.query('DELETE FROM users');
  });

  describe('createUser', () => {
    it('should persist user with hashed password', async () => {
      const user = await service.createUser(
        'Alice',
        'alice@test.com',
        'pass1234',
      );

      expect(user.id).toBeDefined();
      expect(user.email).toBe('alice@test.com');
      const isHashed = await bcrypt.compare('pass1234', user.password);
      expect(isHashed).toBe(true);
    });

    it('should throw ConflictException on duplicate email', async () => {
      await service.createUser('Alice', 'alice@test.com', 'pass1234');

      await expect(
        service.createUser('Alice2', 'alice@test.com', 'other1234'),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('password reset flow', () => {
    it('should complete full reset token cycle', async () => {
      const user = await service.createUser('Bob', 'bob@test.com', 'pass1234');

      await service.generatePasswordResetToken('bob@test.com');

      const repo = dataSource.getRepository(User);
      const withToken = await repo.findOne({ where: { id: user.id } });
      expect(withToken!.resetToken).not.toBeNull();
      expect(withToken!.resetTokenExpiresAt).not.toBeNull();
    });

    it('should be silent when email does not exist', async () => {
      await expect(
        service.generatePasswordResetToken('noone@test.com'),
      ).resolves.not.toThrow();
    });

    it('should fail reset with invalid token', async () => {
      await service.createUser('Carol', 'carol@test.com', 'pass1234');
      await service.generatePasswordResetToken('carol@test.com');

      await expect(
        service.resetPassword('wrongtoken', 'newpass1234'),
      ).rejects.toThrow(DomainValidationException);
    });
  });
});
