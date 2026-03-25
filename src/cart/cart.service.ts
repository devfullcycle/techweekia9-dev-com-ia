import { Injectable } from '@nestjs/common';
import { UnauthorizedException } from '../common/exceptions/unauthorized.exception.js';
import { NotFoundException } from '../common/exceptions/not-found.exception.js';
import { DomainValidationException } from '../common/exceptions/validation.exception.js';
import { ProductsService } from '../products/products.service.js';
import { CartRepository } from './cart.repository.js';
import { AddItemDto } from './dto/add-item.dto.js';
import { UpdateItemDto } from './dto/update-item.dto.js';
import { CartItem } from './entities/cart-item.entity.js';
import { Cart } from './entities/cart.entity.js';

export interface CartItemResponse {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  hasStockIssue: boolean;
}

export interface CartResponse {
  id: string;
  items: CartItemResponse[];
  total: number;
}

@Injectable()
export class CartService {
  constructor(
    private readonly cartRepo: CartRepository,
    private readonly productsService: ProductsService,
  ) {}

  async getOrCreateCart(userId?: string, sessionId?: string): Promise<Cart> {
    let cart: Cart | null = null;

    if (userId) {
      cart = await this.cartRepo.findByUserId(userId);
    } else if (sessionId) {
      cart = await this.cartRepo.findBySessionId(sessionId);
    }

    if (!cart) {
      const newCart = new Cart();
      newCart.userId = userId ?? null;
      newCart.sessionId = sessionId ?? null;
      newCart.items = [];
      cart = await this.cartRepo.save(newCart);
    }

    return cart;
  }

  async getCart(userId?: string, sessionId?: string): Promise<CartResponse> {
    const cart = await this.getOrCreateCart(userId, sessionId);
    return this.buildCartResponse(cart);
  }

  async addItem(
    dto: AddItemDto,
    userId?: string,
    sessionId?: string,
  ): Promise<CartResponse> {
    const product = await this.productsService.findOne(dto.productId);

    if (!product.active) {
      throw new DomainValidationException('Product is not available');
    }

    if (dto.quantity < 1) {
      throw new DomainValidationException('Quantity must be at least 1');
    }

    const cart = await this.getOrCreateCart(userId, sessionId);
    const existingItem = cart.items.find(
      (item) => item.product.id === dto.productId,
    );

    if (existingItem) {
      const newQuantity = existingItem.quantity + dto.quantity;
      if (newQuantity > product.stock) {
        throw new DomainValidationException('Insufficient stock');
      }
      existingItem.quantity = newQuantity;
      await this.cartRepo.saveItem(existingItem);
    } else {
      if (dto.quantity > product.stock) {
        throw new DomainValidationException('Insufficient stock');
      }
      const item = new CartItem();
      item.cart = cart;
      item.product = product;
      item.quantity = dto.quantity;
      item.unitPrice = product.promotionalPrice ?? product.price;
      await this.cartRepo.saveItem(item);
    }

    return this.getCart(userId, sessionId);
  }

  async updateItem(
    itemId: string,
    dto: UpdateItemDto,
    userId?: string,
    sessionId?: string,
  ): Promise<CartResponse> {
    const item = await this.cartRepo.findItemById(itemId);
    if (!item) throw new NotFoundException('CartItem', itemId);

    this.assertOwnership(item.cart, userId, sessionId);

    if (dto.quantity > item.product.stock) {
      throw new DomainValidationException('Insufficient stock');
    }

    item.quantity = dto.quantity;
    await this.cartRepo.saveItem(item);

    return this.getCart(userId, sessionId);
  }

  async removeItem(
    itemId: string,
    userId?: string,
    sessionId?: string,
  ): Promise<void> {
    const item = await this.cartRepo.findItemById(itemId);
    if (!item) throw new NotFoundException('CartItem', itemId);

    this.assertOwnership(item.cart, userId, sessionId);

    await this.cartRepo.deleteItem(itemId);
  }

  async clearCart(userId?: string, sessionId?: string): Promise<void> {
    const cart = await this.getOrCreateCart(userId, sessionId);
    await this.cartRepo.clearItems(cart.id);
  }

  async mergeCart(userId: string, sessionId: string): Promise<CartResponse> {
    const anonCart = await this.cartRepo.findBySessionId(sessionId);

    if (!anonCart || anonCart.items.length === 0) {
      return this.getCart(userId);
    }

    const authCart = await this.getOrCreateCart(userId);

    for (const anonItem of anonCart.items) {
      const existingItem = authCart.items.find(
        (i) => i.product.id === anonItem.product.id,
      );

      if (existingItem) {
        const newQuantity = Math.min(
          existingItem.quantity + anonItem.quantity,
          anonItem.product.stock,
        );
        existingItem.quantity = newQuantity;
        await this.cartRepo.saveItem(existingItem);
      } else {
        anonItem.cart = authCart;
        await this.cartRepo.saveItem(anonItem);
      }
    }

    await this.cartRepo.deleteCart(anonCart.id);

    return this.getCart(userId);
  }

  private assertOwnership(
    cart: Cart,
    userId?: string,
    sessionId?: string,
  ): void {
    if (userId) {
      if (cart.userId !== userId) throw new UnauthorizedException();
    } else if (sessionId) {
      if (cart.sessionId !== sessionId) throw new UnauthorizedException();
    }
  }

  private buildCartResponse(cart: Cart): CartResponse {
    const items: CartItemResponse[] = cart.items.map((item) => {
      const unitPrice = Number(item.unitPrice);
      return {
        id: item.id,
        productId: item.product.id,
        productName: item.product.name,
        quantity: item.quantity,
        unitPrice,
        subtotal: unitPrice * item.quantity,
        hasStockIssue: item.product.stock < item.quantity,
      };
    });

    const total = items.reduce((sum, item) => sum + item.subtotal, 0);
    return { id: cart.id, items, total };
  }
}
