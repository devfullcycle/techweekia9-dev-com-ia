import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Address } from './entities/address.entity.js';
import { User } from './entities/user.entity.js';
import { AddressesRepository } from './addresses.repository.js';
import { UsersRepository } from './users.repository.js';
import { UsersService } from './users.service.js';
import { UsersController } from './users.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([User, Address])],
  providers: [UsersService, UsersRepository, AddressesRepository],
  controllers: [UsersController],
  exports: [UsersService],
})
export class UsersModule {}
