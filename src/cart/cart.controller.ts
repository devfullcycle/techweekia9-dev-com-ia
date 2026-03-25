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
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import {
  CurrentUser,
  CurrentUserPayload,
} from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard.js';
import { CartService, CartResponse } from './cart.service.js';
import { AddItemDto } from './dto/add-item.dto.js';
import { MergeCartDto } from './dto/merge-cart.dto.js';
import { UpdateItemDto } from './dto/update-item.dto.js';

@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  getCart(
    @CurrentUser() user: CurrentUserPayload | undefined,
    @Req() req: Request,
  ): Promise<CartResponse> {
    const { userId, sessionId } = this.resolveIdentity(user, req);
    return this.cartService.getCart(userId, sessionId);
  }

  @Post('items')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(OptionalJwtAuthGuard)
  addItem(
    @Body() dto: AddItemDto,
    @CurrentUser() user: CurrentUserPayload | undefined,
    @Req() req: Request,
  ): Promise<CartResponse> {
    const { userId, sessionId } = this.resolveIdentity(user, req);
    return this.cartService.addItem(dto, userId, sessionId);
  }

  @Patch('items/:itemId')
  @UseGuards(OptionalJwtAuthGuard)
  updateItem(
    @Param('itemId') itemId: string,
    @Body() dto: UpdateItemDto,
    @CurrentUser() user: CurrentUserPayload | undefined,
    @Req() req: Request,
  ): Promise<CartResponse> {
    const { userId, sessionId } = this.resolveIdentity(user, req);
    return this.cartService.updateItem(itemId, dto, userId, sessionId);
  }

  @Delete('items/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(OptionalJwtAuthGuard)
  removeItem(
    @Param('itemId') itemId: string,
    @CurrentUser() user: CurrentUserPayload | undefined,
    @Req() req: Request,
  ): Promise<void> {
    const { userId, sessionId } = this.resolveIdentity(user, req);
    return this.cartService.removeItem(itemId, userId, sessionId);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(OptionalJwtAuthGuard)
  clearCart(
    @CurrentUser() user: CurrentUserPayload | undefined,
    @Req() req: Request,
  ): Promise<void> {
    const { userId, sessionId } = this.resolveIdentity(user, req);
    return this.cartService.clearCart(userId, sessionId);
  }

  @Post('merge')
  @UseGuards(JwtAuthGuard)
  mergeCart(
    @Body() dto: MergeCartDto,
    @CurrentUser() user: CurrentUserPayload,
  ): Promise<CartResponse> {
    return this.cartService.mergeCart(user.id, dto.sessionId);
  }

  private resolveIdentity(
    user: CurrentUserPayload | undefined,
    req: Request,
  ): { userId?: string; sessionId?: string } {
    if (user?.id) return { userId: user.id };
    const sessionId = req.headers['x-session-id'] as string | undefined;
    return { sessionId };
  }
}
