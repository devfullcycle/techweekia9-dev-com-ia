import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import {
  CurrentUser,
  CurrentUserPayload,
} from '../auth/decorators/current-user.decorator.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { CreateAddressDto } from './dto/create-address.dto.js';
import { UpdateAddressDto } from './dto/update-address.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { UsersService } from './users.service.js';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  async getMe(@CurrentUser() currentUser: CurrentUserPayload) {
    const user = await this.usersService.findById(currentUser.id);
    const {
      password: _,
      resetToken: __,
      resetTokenExpiresAt: ___,
      ...safe
    } = user;
    return safe;
  }

  @Patch('me')
  async updateProfile(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Body() dto: UpdateProfileDto,
  ) {
    const user = await this.usersService.updateProfile(currentUser.id, dto);
    const {
      password: _,
      resetToken: __,
      resetTokenExpiresAt: ___,
      ...safe
    } = user;
    return safe;
  }

  @Patch('me/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  changePassword(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.usersService.changePassword(currentUser.id, dto);
  }

  @Get('me/addresses')
  getAddresses(@CurrentUser() currentUser: CurrentUserPayload) {
    return this.usersService.getAddresses(currentUser.id);
  }

  @Post('me/addresses')
  @HttpCode(HttpStatus.CREATED)
  createAddress(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Body() dto: CreateAddressDto,
  ) {
    return this.usersService.createAddress(currentUser.id, dto);
  }

  @Patch('me/addresses/:id')
  updateAddress(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('id') addressId: string,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.usersService.updateAddress(currentUser.id, addressId, dto);
  }

  @Delete('me/addresses/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteAddress(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('id') addressId: string,
  ) {
    return this.usersService.deleteAddress(currentUser.id, addressId);
  }

  @Patch('me/addresses/:id/default')
  setDefaultAddress(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('id') addressId: string,
  ) {
    return this.usersService.setDefaultAddress(currentUser.id, addressId);
  }
}
