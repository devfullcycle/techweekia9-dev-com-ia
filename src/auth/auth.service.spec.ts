import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { ConflictException } from '../common/exceptions/conflict.exception.js';
import { UnauthorizedException } from '../common/exceptions/unauthorized.exception.js';
import { UsersService } from '../users/users.service.js';
import { User } from '../users/entities/user.entity.js';
import { Role } from '../users/enums/role.enum.js';
import { AuthService } from './auth.service.js';

const mockUsersService = () => ({
  createUser: jest.fn(),
  findByEmail: jest.fn(),
  generatePasswordResetToken: jest.fn(),
  resetPassword: jest.fn(),
});

const mockJwtService = () => ({
  sign: jest.fn(),
});

describe('AuthService', () => {
  let service: AuthService;
  let usersService: ReturnType<typeof mockUsersService>;
  let jwtService: ReturnType<typeof mockJwtService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useFactory: mockUsersService },
        { provide: JwtService, useFactory: mockJwtService },
      ],
    }).compile();

    service = module.get(AuthService);
    usersService = module.get(UsersService);
    jwtService = module.get(JwtService);
  });

  describe('register', () => {
    it('should create user and return safe fields', async () => {
      const user = {
        id: 'uuid',
        name: 'Alice',
        email: 'alice@test.com',
        password: 'hashed',
        resetToken: null,
        resetTokenExpiresAt: null,
        role: Role.CUSTOMER,
      } as User;
      usersService.createUser.mockResolvedValue(user);

      const result = await service.register({ name: 'Alice', email: 'alice@test.com', password: 'pass1234' });

      expect(result).not.toHaveProperty('password');
      expect(result).not.toHaveProperty('resetToken');
      expect(result.email).toBe('alice@test.com');
    });

    it('should propagate ConflictException from usersService', async () => {
      usersService.createUser.mockRejectedValue(new ConflictException('Email in use'));

      await expect(
        service.register({ name: 'Alice', email: 'alice@test.com', password: 'pass1234' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('login', () => {
    it('should return accessToken on valid credentials', async () => {
      const user = {
        id: 'uuid',
        email: 'alice@test.com',
        password: await bcrypt.hash('pass1234', 10),
        role: Role.CUSTOMER,
      } as User;
      usersService.findByEmail.mockResolvedValue(user);
      jwtService.sign.mockReturnValue('token123');

      const result = await service.login({ email: 'alice@test.com', password: 'pass1234' });

      expect(result).toEqual({ accessToken: 'token123' });
      expect(jwtService.sign).toHaveBeenCalledWith({ sub: 'uuid', email: 'alice@test.com', role: Role.CUSTOMER });
    });

    it('should throw UnauthorizedException when email not found', async () => {
      usersService.findByEmail.mockResolvedValue(null);

      await expect(service.login({ email: 'bad@test.com', password: 'pass' })).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when password is wrong', async () => {
      const user = {
        id: 'uuid',
        email: 'alice@test.com',
        password: await bcrypt.hash('correct', 10),
        role: Role.CUSTOMER,
      } as User;
      usersService.findByEmail.mockResolvedValue(user);

      await expect(service.login({ email: 'alice@test.com', password: 'wrong' })).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('logout', () => {
    it('should return a message', () => {
      expect(service.logout()).toEqual({ message: 'Logged out' });
    });
  });

  describe('requestPasswordReset', () => {
    it('should delegate to usersService', async () => {
      usersService.generatePasswordResetToken.mockResolvedValue(undefined);

      await service.requestPasswordReset({ email: 'alice@test.com' });

      expect(usersService.generatePasswordResetToken).toHaveBeenCalledWith('alice@test.com');
    });
  });

  describe('resetPassword', () => {
    it('should delegate to usersService', async () => {
      usersService.resetPassword.mockResolvedValue(undefined);

      await service.resetPassword({ token: 'rawtoken', newPassword: 'newpass123' });

      expect(usersService.resetPassword).toHaveBeenCalledWith('rawtoken', 'newpass123');
    });
  });
});
