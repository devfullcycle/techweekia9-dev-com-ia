import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CartItem } from './entities/cart-item.entity.js';
import { Cart } from './entities/cart.entity.js';

@Injectable()
export class CartRepository {
  constructor(
    @InjectRepository(Cart)
    private readonly cartRepo: Repository<Cart>,
    @InjectRepository(CartItem)
    private readonly cartItemRepo: Repository<CartItem>,
  ) {}

  findByUserId(userId: string): Promise<Cart | null> {
    return this.cartRepo.findOne({
      where: { userId },
      relations: { items: { product: true } },
    });
  }

  findBySessionId(sessionId: string): Promise<Cart | null> {
    return this.cartRepo.findOne({
      where: { sessionId },
      relations: { items: { product: true } },
    });
  }

  findItemById(itemId: string): Promise<CartItem | null> {
    return this.cartItemRepo.findOne({
      where: { id: itemId },
      relations: { cart: true, product: true },
    });
  }

  save(cart: Cart): Promise<Cart> {
    return this.cartRepo.save(cart);
  }

  saveItem(item: CartItem): Promise<CartItem> {
    return this.cartItemRepo.save(item);
  }

  async deleteItem(itemId: string): Promise<void> {
    await this.cartItemRepo.delete(itemId);
  }

  async clearItems(cartId: string): Promise<void> {
    await this.cartItemRepo.delete({ cart: { id: cartId } });
  }

  async deleteCart(cartId: string): Promise<void> {
    await this.cartRepo.delete(cartId);
  }
}
