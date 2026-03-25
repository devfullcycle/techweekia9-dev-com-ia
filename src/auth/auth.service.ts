import * as bcrypt from 'bcrypt';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { UnauthorizedException } from '../common/exceptions/unauthorized.exception.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { RequestPasswordResetDto } from './dto/request-password-reset.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { UsersService } from '../users/users.service.js';
import { User } from '../users/entities/user.entity.js';

type SafeUser = Omit<User, 'password' | 'resetToken' | 'resetTokenExpiresAt'>;

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async register(dto: RegisterDto): Promise<SafeUser> {
    const user = await this.usersService.createUser(
      dto.name,
      dto.email,
      dto.password,
    );
    this.eventEmitter.emit('user.registered', {
      name: user.name,
      email: user.email,
    });
    const {
      password: _,
      resetToken: __,
      resetTokenExpiresAt: ___,
      ...safe
    } = user;
    return safe;
  }

  async login(dto: LoginDto): Promise<{ accessToken: string }> {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.password);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    const accessToken = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return { accessToken };
  }

  logout(): { message: string } {
    return { message: 'Logged out' };
  }

  async requestPasswordReset(dto: RequestPasswordResetDto): Promise<void> {
    const result = await this.usersService.generatePasswordResetToken(
      dto.email,
    );
    if (result) {
      this.eventEmitter.emit('password.reset.requested', {
        email: result.email,
        rawToken: result.rawToken,
      });
    }
  }

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    await this.usersService.resetPassword(dto.token, dto.newPassword);
  }
}
