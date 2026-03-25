import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { ConflictException } from '../common/exceptions/conflict.exception.js';
import { NotFoundException } from '../common/exceptions/not-found.exception.js';
import { DomainValidationException } from '../common/exceptions/validation.exception.js';
import { AddressesRepository } from './addresses.repository.js';
import { UsersRepository } from './users.repository.js';
import { UsersService } from './users.service.js';
import { User } from './entities/user.entity.js';
import { Address } from './entities/address.entity.js';
import { Role } from './enums/role.enum.js';
import { AddressLabel } from './enums/address-label.enum.js';

const mockUsersRepo = () => ({
  findById: jest.fn(),
  findByEmail: jest.fn(),
  findAllWithActiveResetToken: jest.fn(),
  save: jest.fn(),
  delete: jest.fn(),
});

const mockAddressesRepo = () => ({
  findByUserId: jest.fn(),
  findById: jest.fn(),
  findDefaultByUserId: jest.fn(),
  save: jest.fn(),
  delete: jest.fn(),
  clearDefaultForUser: jest.fn(),
});

function makeUser(overrides: Partial<User> = {}): User {
  return Object.assign(new User(), {
    id: 'user-id',
    name: 'Alice',
    email: 'alice@test.com',
    password: 'hashed',
    phone: null,
    role: Role.CUSTOMER,
    resetToken: null,
    resetTokenExpiresAt: null,
    addresses: [],
    ...overrides,
  });
}

function makeAddress(overrides: Partial<Address> = {}): Address {
  return Object.assign(new Address(), {
    id: 'addr-id',
    zip: '01310-100',
    street: 'Av. Paulista',
    number: '1000',
    complement: null,
    neighborhood: 'Bela Vista',
    city: 'São Paulo',
    state: 'SP',
    label: AddressLabel.HOME,
    isDefault: false,
    user: makeUser(),
    ...overrides,
  });
}

describe('UsersService', () => {
  let service: UsersService;
  let usersRepo: ReturnType<typeof mockUsersRepo>;
  let addressesRepo: ReturnType<typeof mockAddressesRepo>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: UsersRepository, useFactory: mockUsersRepo },
        { provide: AddressesRepository, useFactory: mockAddressesRepo },
      ],
    }).compile();

    service = module.get(UsersService);
    usersRepo = module.get(UsersRepository);
    addressesRepo = module.get(AddressesRepository);
  });

  describe('createUser', () => {
    it('should hash the password with bcrypt and save', async () => {
      usersRepo.findByEmail.mockResolvedValue(null);
      usersRepo.save.mockImplementation((u: User) =>
        Promise.resolve({ ...u, id: 'new-id' }),
      );

      const user = await service.createUser(
        'Alice',
        'alice@test.com',
        'pass1234',
      );

      expect(user.id).toBe('new-id');
      const isHashed = await bcrypt.compare(
        'pass1234',
        usersRepo.save.mock.calls[0][0].password,
      );
      expect(isHashed).toBe(true);
    });

    it('should throw ConflictException when email already exists', async () => {
      usersRepo.findByEmail.mockResolvedValue(makeUser());

      await expect(
        service.createUser('Bob', 'alice@test.com', 'pass1234'),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findById', () => {
    it('should return user when found', async () => {
      const user = makeUser();
      usersRepo.findById.mockResolvedValue(user);

      const result = await service.findById('user-id');
      expect(result).toBe(user);
    });

    it('should throw NotFoundException when not found', async () => {
      usersRepo.findById.mockResolvedValue(null);

      await expect(service.findById('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('changePassword', () => {
    it('should update password when currentPassword is correct', async () => {
      const hashed = await bcrypt.hash('correct', 10);
      const user = makeUser({ password: hashed });
      usersRepo.findById.mockResolvedValue(user);
      usersRepo.save.mockImplementation((u: User) => Promise.resolve(u));

      await service.changePassword('user-id', {
        currentPassword: 'correct',
        newPassword: 'newpass1234',
      });

      const savedPassword = usersRepo.save.mock.calls[0][0].password;
      const isNew = await bcrypt.compare('newpass1234', savedPassword);
      expect(isNew).toBe(true);
    });

    it('should throw DomainValidationException when currentPassword is wrong', async () => {
      const user = makeUser({ password: await bcrypt.hash('correct', 10) });
      usersRepo.findById.mockResolvedValue(user);

      await expect(
        service.changePassword('user-id', {
          currentPassword: 'wrong',
          newPassword: 'newpass1234',
        }),
      ).rejects.toThrow(DomainValidationException);
    });
  });

  describe('generatePasswordResetToken', () => {
    it('should return { email, rawToken } when user exists', async () => {
      const user = makeUser();
      usersRepo.findByEmail.mockResolvedValue(user);
      usersRepo.save.mockImplementation((u: User) => Promise.resolve(u));

      const result = await service.generatePasswordResetToken('alice@test.com');

      expect(result).not.toBeNull();
      expect(result!.email).toBe('alice@test.com');
      expect(typeof result!.rawToken).toBe('string');
      expect(result!.rawToken.length).toBeGreaterThan(0);
    });

    it('should return null when email does not exist', async () => {
      usersRepo.findByEmail.mockResolvedValue(null);

      const result =
        await service.generatePasswordResetToken('unknown@test.com');

      expect(result).toBeNull();
      expect(usersRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    it('should throw DomainValidationException when no candidates', async () => {
      usersRepo.findAllWithActiveResetToken.mockResolvedValue([]);

      await expect(
        service.resetPassword('rawtoken', 'newpass'),
      ).rejects.toThrow(DomainValidationException);
    });

    it('should throw DomainValidationException when token does not match any candidate', async () => {
      const user = makeUser({
        resetToken: await bcrypt.hash('other-token', 10),
      });
      usersRepo.findAllWithActiveResetToken.mockResolvedValue([user]);

      await expect(
        service.resetPassword('wrong-token', 'newpass'),
      ).rejects.toThrow(DomainValidationException);
    });

    it('should reset password and clear token when valid', async () => {
      const rawToken = 'valid-token';
      const user = makeUser({
        resetToken: await bcrypt.hash(rawToken, 10),
        resetTokenExpiresAt: new Date(Date.now() + 60000),
      });
      usersRepo.findAllWithActiveResetToken.mockResolvedValue([user]);
      usersRepo.save.mockImplementation((u: User) => Promise.resolve(u));

      await service.resetPassword(rawToken, 'newpass1234');

      const saved = usersRepo.save.mock.calls[0][0] as User;
      expect(saved.resetToken).toBeNull();
      expect(saved.resetTokenExpiresAt).toBeNull();
      const isNew = await bcrypt.compare('newpass1234', saved.password);
      expect(isNew).toBe(true);
    });
  });

  describe('setDefaultAddress', () => {
    it('should clear previous defaults and set new default', async () => {
      const address = makeAddress({ isDefault: false });
      addressesRepo.findById.mockResolvedValue(address);
      addressesRepo.clearDefaultForUser.mockResolvedValue(undefined);
      addressesRepo.save.mockImplementation((a: Address) => Promise.resolve(a));

      const result = await service.setDefaultAddress('user-id', 'addr-id');

      expect(addressesRepo.clearDefaultForUser).toHaveBeenCalledWith('user-id');
      expect(result.isDefault).toBe(true);
    });

    it('should throw NotFoundException when address belongs to another user', async () => {
      const address = makeAddress({ user: makeUser({ id: 'other-user' }) });
      addressesRepo.findById.mockResolvedValue(address);

      await expect(
        service.setDefaultAddress('user-id', 'addr-id'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
