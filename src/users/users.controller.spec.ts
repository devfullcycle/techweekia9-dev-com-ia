import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CurrentUserPayload } from '../auth/decorators/current-user.decorator.js';
import { Role } from './enums/role.enum.js';
import { AddressLabel } from './enums/address-label.enum.js';
import { Address } from './entities/address.entity.js';
import { User } from './entities/user.entity.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

const mockUsersService = () => ({
  findById: jest.fn(),
  updateProfile: jest.fn(),
  changePassword: jest.fn(),
  getAddresses: jest.fn(),
  createAddress: jest.fn(),
  updateAddress: jest.fn(),
  deleteAddress: jest.fn(),
  setDefaultAddress: jest.fn(),
});

const currentUser: CurrentUserPayload = {
  id: 'user-id',
  email: 'alice@test.com',
  role: Role.CUSTOMER,
};

function safeUser(): Omit<
  User,
  'password' | 'resetToken' | 'resetTokenExpiresAt'
> {
  return {
    id: 'user-id',
    name: 'Alice',
    email: 'alice@test.com',
    phone: null,
    role: Role.CUSTOMER,
    addresses: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  } as any;
}

function makeAddress(): Address {
  return {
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
  } as Address;
}

describe('UsersController', () => {
  let controller: UsersController;
  let usersService: ReturnType<typeof mockUsersService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useFactory: mockUsersService }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(UsersController);
    usersService = module.get(UsersService);
  });

  describe('getMe', () => {
    it('should return user without sensitive fields', async () => {
      const user = {
        ...safeUser(),
        password: 'hashed',
        resetToken: null,
        resetTokenExpiresAt: null,
      };
      usersService.findById.mockResolvedValue(user);

      const result = await controller.getMe(currentUser);

      expect(result).not.toHaveProperty('password');
      expect(result).not.toHaveProperty('resetToken');
      expect(usersService.findById).toHaveBeenCalledWith('user-id');
    });
  });

  describe('updateProfile', () => {
    it('should return updated user without sensitive fields', async () => {
      const user = {
        ...safeUser(),
        name: 'Alice Updated',
        password: 'hashed',
        resetToken: null,
        resetTokenExpiresAt: null,
      };
      usersService.updateProfile.mockResolvedValue(user);

      const result = await controller.updateProfile(currentUser, {
        name: 'Alice Updated',
      });

      expect(result).not.toHaveProperty('password');
      expect(usersService.updateProfile).toHaveBeenCalledWith('user-id', {
        name: 'Alice Updated',
      });
    });
  });

  describe('getAddresses', () => {
    it('should return addresses for the current user', async () => {
      const addresses = [makeAddress()];
      usersService.getAddresses.mockResolvedValue(addresses);

      const result = await controller.getAddresses(currentUser);

      expect(result).toBe(addresses);
      expect(usersService.getAddresses).toHaveBeenCalledWith('user-id');
    });
  });

  describe('createAddress', () => {
    it('should delegate to usersService with correct userId', async () => {
      const address = makeAddress();
      usersService.createAddress.mockResolvedValue(address);
      const dto = {
        zip: '01310-100',
        street: 'Av. Paulista',
        number: '1000',
        neighborhood: 'Bela Vista',
        city: 'São Paulo',
        state: 'SP',
      };

      const result = await controller.createAddress(currentUser, dto);

      expect(result).toBe(address);
      expect(usersService.createAddress).toHaveBeenCalledWith('user-id', dto);
    });
  });

  describe('setDefaultAddress', () => {
    it('should delegate with correct userId and addressId', async () => {
      const address = { ...makeAddress(), isDefault: true };
      usersService.setDefaultAddress.mockResolvedValue(address);

      const result = await controller.setDefaultAddress(currentUser, 'addr-id');

      expect(result.isDefault).toBe(true);
      expect(usersService.setDefaultAddress).toHaveBeenCalledWith(
        'user-id',
        'addr-id',
      );
    });
  });
});
