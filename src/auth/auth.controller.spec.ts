import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { Role } from '../users/enums/role.enum.js';
import { User } from '../users/entities/user.entity.js';

const mockAuthService = () => ({
  register: jest.fn(),
  login: jest.fn(),
  logout: jest.fn(),
  requestPasswordReset: jest.fn(),
  resetPassword: jest.fn(),
});

describe('AuthController', () => {
  let controller: AuthController;
  let authService: ReturnType<typeof mockAuthService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useFactory: mockAuthService }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AuthController);
    authService = module.get(AuthService);
  });

  describe('register', () => {
    it('should return user without password', async () => {
      const safe = {
        id: 'uuid',
        name: 'Alice',
        email: 'alice@test.com',
        role: Role.CUSTOMER,
      };
      authService.register.mockResolvedValue(safe);

      const result = await controller.register({
        name: 'Alice',
        email: 'alice@test.com',
        password: 'pass1234',
      });

      expect(result).not.toHaveProperty('password');
      expect(result.email).toBe('alice@test.com');
    });
  });

  describe('login', () => {
    it('should return accessToken', async () => {
      authService.login.mockResolvedValue({ accessToken: 'token' });

      const result = await controller.login({
        email: 'alice@test.com',
        password: 'pass1234',
      });

      expect(result).toEqual({ accessToken: 'token' });
    });
  });

  describe('logout', () => {
    it('should return message', () => {
      authService.logout.mockReturnValue({ message: 'Logged out' });

      expect(controller.logout()).toEqual({ message: 'Logged out' });
    });
  });

  describe('requestPasswordReset', () => {
    it('should delegate to authService', async () => {
      authService.requestPasswordReset.mockResolvedValue(undefined);

      await controller.requestPasswordReset({ email: 'alice@test.com' });

      expect(authService.requestPasswordReset).toHaveBeenCalledWith({
        email: 'alice@test.com',
      });
    });
  });

  describe('resetPassword', () => {
    it('should delegate to authService', async () => {
      authService.resetPassword.mockResolvedValue(undefined);

      await controller.resetPassword({
        token: 'raw',
        newPassword: 'newpass123',
      });

      expect(authService.resetPassword).toHaveBeenCalledWith({
        token: 'raw',
        newPassword: 'newpass123',
      });
    });
  });
});
