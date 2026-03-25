import { Test, TestingModule } from '@nestjs/testing';
import { DomainValidationException } from '../common/exceptions/validation.exception.js';
import { NotFoundException } from '../common/exceptions/not-found.exception.js';
import { UnauthorizedException } from '../common/exceptions/unauthorized.exception.js';
import { ProductsService } from '../products/products.service.js';
import { Product } from '../products/entities/product.entity.js';
import { CartRepository } from './cart.repository.js';
import { CartService } from './cart.service.js';
import { CartItem } from './entities/cart-item.entity.js';
import { Cart } from './entities/cart.entity.js';

const mockCartRepo = () => ({
  findByUserId: jest.fn(),
  findBySessionId: jest.fn(),
  findItemById: jest.fn(),
  save: jest.fn(),
  saveItem: jest.fn(),
  deleteItem: jest.fn(),
  clearItems: jest.fn(),
  deleteCart: jest.fn(),
});

const mockProductsService = () => ({
  findOne: jest.fn(),
});

function makeProduct(overrides: Partial<Product> = {}): Product {
  const p = new Product();
  Object.assign(p, {
    id: 'prod-uuid',
    name: 'Produto Teste',
    price: 100,
    promotionalPrice: null,
    stock: 10,
    active: true,
    ...overrides,
  });
  return p;
}

function makeCart(overrides: Partial<Cart> = {}): Cart {
  const c = new Cart();
  Object.assign(c, {
    id: 'cart-uuid',
    userId: 'user-uuid',
    sessionId: null,
    items: [],
    ...overrides,
  });
  return c;
}

function makeCartItem(overrides: Partial<CartItem> = {}): CartItem {
  const item = new CartItem();
  Object.assign(item, {
    id: 'item-uuid',
    quantity: 1,
    unitPrice: 100,
    product: makeProduct(),
    cart: makeCart(),
    ...overrides,
  });
  return item;
}

describe('CartService', () => {
  let service: CartService;
  let cartRepo: ReturnType<typeof mockCartRepo>;
  let productsService: ReturnType<typeof mockProductsService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartService,
        { provide: CartRepository, useFactory: mockCartRepo },
        { provide: ProductsService, useFactory: mockProductsService },
      ],
    }).compile();

    service = module.get(CartService);
    cartRepo = module.get(CartRepository);
    productsService = module.get(ProductsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('addItem', () => {
    it('should create cart and add item when cart does not exist', async () => {
      const product = makeProduct({
        id: 'prod-1',
        price: 50,
        promotionalPrice: null,
        active: true,
        stock: 10,
      });
      productsService.findOne.mockResolvedValue(product);

      cartRepo.findByUserId.mockResolvedValueOnce(null); // getOrCreateCart
      const newCart = makeCart({ id: 'cart-1', userId: 'user-1', items: [] });
      cartRepo.save.mockResolvedValue(newCart);
      const savedItem = makeCartItem({
        id: 'item-1',
        product,
        quantity: 2,
        unitPrice: 50,
        cart: newCart,
      });
      cartRepo.saveItem.mockResolvedValue(savedItem);

      const cartWithItem = makeCart({
        id: 'cart-1',
        userId: 'user-1',
        items: [savedItem],
      });
      cartRepo.findByUserId.mockResolvedValueOnce(cartWithItem); // getCart at end

      const result = await service.addItem(
        { productId: 'prod-1', quantity: 2 },
        'user-1',
      );

      expect(cartRepo.save).toHaveBeenCalledTimes(1);
      expect(cartRepo.saveItem).toHaveBeenCalledTimes(1);
      expect(result.items).toHaveLength(1);
      expect(result.items[0].quantity).toBe(2);
      expect(result.items[0].unitPrice).toBe(50);
    });

    it('should increment quantity when product already exists in cart', async () => {
      const product = makeProduct({
        id: 'prod-1',
        price: 100,
        active: true,
        stock: 10,
      });
      productsService.findOne.mockResolvedValue(product);

      const existingItem = makeCartItem({
        id: 'item-1',
        product,
        quantity: 3,
        unitPrice: 100,
      });
      const cart = makeCart({
        id: 'cart-1',
        userId: 'user-1',
        items: [existingItem],
      });
      cartRepo.findByUserId.mockResolvedValue(cart);
      cartRepo.saveItem.mockResolvedValue({ ...existingItem, quantity: 5 });

      const updatedItem = makeCartItem({
        id: 'item-1',
        product,
        quantity: 5,
        unitPrice: 100,
      });
      const updatedCart = makeCart({
        id: 'cart-1',
        userId: 'user-1',
        items: [updatedItem],
      });
      // Second call in getCart
      cartRepo.findByUserId
        .mockResolvedValueOnce(cart) // getOrCreateCart in addItem
        .mockResolvedValueOnce(updatedCart); // getCart at end

      const result = await service.addItem(
        { productId: 'prod-1', quantity: 2 },
        'user-1',
      );

      expect(cartRepo.save).not.toHaveBeenCalled(); // cart already existed
      expect(cartRepo.saveItem).toHaveBeenCalledWith(
        expect.objectContaining({ quantity: 5 }),
      );
      expect(result.items[0].quantity).toBe(5);
    });

    it('should use promotionalPrice as unitPrice when available', async () => {
      const product = makeProduct({
        id: 'prod-1',
        price: 100,
        promotionalPrice: 75,
        active: true,
        stock: 10,
      });
      productsService.findOne.mockResolvedValue(product);

      cartRepo.findByUserId.mockResolvedValueOnce(null);
      const cart = makeCart({ id: 'cart-1', userId: 'user-1', items: [] });
      cartRepo.save.mockResolvedValue(cart);
      const savedItem = makeCartItem({
        product,
        quantity: 1,
        unitPrice: 75,
        cart,
      });
      cartRepo.saveItem.mockResolvedValue(savedItem);
      const cartWithItem = makeCart({
        id: 'cart-1',
        userId: 'user-1',
        items: [savedItem],
      });
      cartRepo.findByUserId.mockResolvedValueOnce(cartWithItem);

      const result = await service.addItem(
        { productId: 'prod-1', quantity: 1 },
        'user-1',
      );

      expect(cartRepo.saveItem).toHaveBeenCalledWith(
        expect.objectContaining({ unitPrice: 75 }),
      );
      expect(result.items[0].unitPrice).toBe(75);
    });

    it('should throw DomainValidationException when product is inactive', async () => {
      productsService.findOne.mockResolvedValue(makeProduct({ active: false }));

      await expect(
        service.addItem({ productId: 'prod-1', quantity: 1 }, 'user-1'),
      ).rejects.toThrow(DomainValidationException);
    });

    it('should throw DomainValidationException when quantity is less than 1', async () => {
      productsService.findOne.mockResolvedValue(makeProduct({ active: true }));

      await expect(
        service.addItem({ productId: 'prod-1', quantity: 0 }, 'user-1'),
      ).rejects.toThrow(DomainValidationException);
    });

    it('should throw DomainValidationException when stock is insufficient for new item', async () => {
      productsService.findOne.mockResolvedValue(
        makeProduct({ active: true, stock: 5 }),
      );

      cartRepo.findByUserId.mockResolvedValueOnce(null);
      cartRepo.save.mockResolvedValue(makeCart({ items: [] }));

      await expect(
        service.addItem({ productId: 'prod-1', quantity: 10 }, 'user-1'),
      ).rejects.toThrow(DomainValidationException);
    });

    it('should throw DomainValidationException when combined quantity exceeds stock for existing item', async () => {
      const product = makeProduct({ active: true, stock: 5 });
      productsService.findOne.mockResolvedValue(product);

      const existingItem = makeCartItem({ product, quantity: 4 });
      const cart = makeCart({ items: [existingItem] });
      cartRepo.findByUserId.mockResolvedValueOnce(cart);

      await expect(
        service.addItem({ productId: 'prod-uuid', quantity: 2 }, 'user-uuid'),
      ).rejects.toThrow(DomainValidationException);
    });
  });

  describe('updateItem', () => {
    it('should update item quantity', async () => {
      const product = makeProduct({ stock: 10 });
      const cart = makeCart({ id: 'cart-1', userId: 'user-1' });
      const item = makeCartItem({ id: 'item-1', product, cart, quantity: 2 });
      cartRepo.findItemById.mockResolvedValue(item);
      cartRepo.saveItem.mockResolvedValue({ ...item, quantity: 5 });

      const updatedItem = makeCartItem({
        id: 'item-1',
        product,
        quantity: 5,
        cart,
      });
      cartRepo.findByUserId.mockResolvedValue(
        makeCart({ id: 'cart-1', userId: 'user-1', items: [updatedItem] }),
      );

      const result = await service.updateItem(
        'item-1',
        { quantity: 5 },
        'user-1',
      );

      expect(cartRepo.saveItem).toHaveBeenCalledWith(
        expect.objectContaining({ quantity: 5 }),
      );
      expect(result.items[0].quantity).toBe(5);
    });

    it('should throw NotFoundException when item does not exist', async () => {
      cartRepo.findItemById.mockResolvedValue(null);

      await expect(
        service.updateItem('nonexistent', { quantity: 2 }, 'user-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw UnauthorizedException when item belongs to different user', async () => {
      const cart = makeCart({ userId: 'other-user' });
      const item = makeCartItem({ cart });
      cartRepo.findItemById.mockResolvedValue(item);

      await expect(
        service.updateItem('item-1', { quantity: 2 }, 'user-1'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw DomainValidationException when quantity exceeds stock', async () => {
      const product = makeProduct({ stock: 3 });
      const cart = makeCart({ userId: 'user-1' });
      const item = makeCartItem({ product, cart });
      cartRepo.findItemById.mockResolvedValue(item);

      await expect(
        service.updateItem('item-1', { quantity: 5 }, 'user-1'),
      ).rejects.toThrow(DomainValidationException);
    });
  });

  describe('removeItem', () => {
    it('should remove item from cart', async () => {
      const cart = makeCart({ userId: 'user-1' });
      const item = makeCartItem({ id: 'item-1', cart });
      cartRepo.findItemById.mockResolvedValue(item);
      cartRepo.deleteItem.mockResolvedValue(undefined);

      await service.removeItem('item-1', 'user-1');

      expect(cartRepo.deleteItem).toHaveBeenCalledWith('item-1');
    });

    it('should throw NotFoundException when item does not exist', async () => {
      cartRepo.findItemById.mockResolvedValue(null);

      await expect(service.removeItem('nonexistent', 'user-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw UnauthorizedException when item belongs to different user', async () => {
      const cart = makeCart({ userId: 'other-user' });
      const item = makeCartItem({ cart });
      cartRepo.findItemById.mockResolvedValue(item);

      await expect(service.removeItem('item-1', 'user-1')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should validate ownership by sessionId for anonymous user', async () => {
      const cart = makeCart({ userId: null, sessionId: 'other-session' });
      const item = makeCartItem({ cart });
      cartRepo.findItemById.mockResolvedValue(item);

      await expect(
        service.removeItem('item-1', undefined, 'my-session'),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('clearCart', () => {
    it('should clear all items from cart', async () => {
      const cart = makeCart({ id: 'cart-1', userId: 'user-1' });
      cartRepo.findByUserId.mockResolvedValue(cart);
      cartRepo.clearItems.mockResolvedValue(undefined);

      await service.clearCart('user-1');

      expect(cartRepo.clearItems).toHaveBeenCalledWith('cart-1');
    });

    it('should create cart if it does not exist, then clear (no-op)', async () => {
      cartRepo.findByUserId.mockResolvedValueOnce(null);
      const newCart = makeCart({ id: 'cart-1', userId: 'user-1', items: [] });
      cartRepo.save.mockResolvedValue(newCart);
      cartRepo.clearItems.mockResolvedValue(undefined);

      await service.clearCart('user-1');

      expect(cartRepo.clearItems).toHaveBeenCalledWith('cart-1');
    });
  });

  describe('mergeCart', () => {
    it('should return auth cart unchanged when anon cart is empty', async () => {
      const anonCart = makeCart({
        userId: null,
        sessionId: 'session-1',
        items: [],
      });
      cartRepo.findBySessionId.mockResolvedValue(anonCart);
      const authCart = makeCart({ userId: 'user-1', items: [] });
      cartRepo.findByUserId.mockResolvedValue(authCart);

      const result = await service.mergeCart('user-1', 'session-1');

      expect(cartRepo.saveItem).not.toHaveBeenCalled();
      expect(cartRepo.deleteCart).not.toHaveBeenCalled();
      expect(result.items).toHaveLength(0);
    });

    it('should return auth cart when anon cart does not exist', async () => {
      cartRepo.findBySessionId.mockResolvedValue(null);
      const authCart = makeCart({ userId: 'user-1', items: [] });
      cartRepo.findByUserId.mockResolvedValue(authCart);

      const result = await service.mergeCart('user-1', 'session-1');

      expect(result.items).toHaveLength(0);
    });

    it('should sum quantities when product exists in both carts', async () => {
      const product = makeProduct({ id: 'prod-1', stock: 10 });
      const anonItem = makeCartItem({ id: 'anon-item', product, quantity: 3 });
      const anonCart = makeCart({
        id: 'anon-cart',
        userId: null,
        sessionId: 'session-1',
        items: [anonItem],
      });
      cartRepo.findBySessionId.mockResolvedValue(anonCart);

      const authItem = makeCartItem({ id: 'auth-item', product, quantity: 4 });
      const authCart = makeCart({
        id: 'auth-cart',
        userId: 'user-1',
        items: [authItem],
      });
      cartRepo.findByUserId.mockResolvedValue(authCart);
      cartRepo.saveItem.mockResolvedValue(undefined);
      cartRepo.deleteCart.mockResolvedValue(undefined);

      // getCart at end
      const mergedItem = makeCartItem({ product, quantity: 7 });
      const mergedCart = makeCart({
        id: 'auth-cart',
        userId: 'user-1',
        items: [mergedItem],
      });
      cartRepo.findByUserId
        .mockResolvedValueOnce(authCart) // getOrCreateCart in mergeCart
        .mockResolvedValueOnce(mergedCart); // getCart at end

      const result = await service.mergeCart('user-1', 'session-1');

      expect(cartRepo.saveItem).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'auth-item', quantity: 7 }),
      );
      expect(cartRepo.deleteCart).toHaveBeenCalledWith('anon-cart');
      expect(result.items[0].quantity).toBe(7);
    });

    it('should cap merged quantity at stock limit', async () => {
      const product = makeProduct({ id: 'prod-1', stock: 5 });
      const anonItem = makeCartItem({ id: 'anon-item', product, quantity: 4 });
      const anonCart = makeCart({
        id: 'anon-cart',
        userId: null,
        sessionId: 'session-1',
        items: [anonItem],
      });
      cartRepo.findBySessionId.mockResolvedValue(anonCart);

      const authItem = makeCartItem({ id: 'auth-item', product, quantity: 3 });
      const authCart = makeCart({
        id: 'auth-cart',
        userId: 'user-1',
        items: [authItem],
      });
      cartRepo.findByUserId
        .mockResolvedValueOnce(authCart)
        .mockResolvedValueOnce(
          makeCart({ id: 'auth-cart', userId: 'user-1', items: [] }),
        );
      cartRepo.saveItem.mockResolvedValue(undefined);
      cartRepo.deleteCart.mockResolvedValue(undefined);

      await service.mergeCart('user-1', 'session-1');

      // 3 + 4 = 7, capped at stock=5
      expect(cartRepo.saveItem).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'auth-item', quantity: 5 }),
      );
    });

    it('should move item to auth cart when product not in auth cart', async () => {
      const product = makeProduct({ id: 'prod-1', stock: 10 });
      const anonItem = makeCartItem({ id: 'anon-item', product, quantity: 2 });
      const anonCart = makeCart({
        id: 'anon-cart',
        userId: null,
        sessionId: 'session-1',
        items: [anonItem],
      });
      cartRepo.findBySessionId.mockResolvedValue(anonCart);

      const authCart = makeCart({
        id: 'auth-cart',
        userId: 'user-1',
        items: [],
      });
      cartRepo.findByUserId
        .mockResolvedValueOnce(authCart)
        .mockResolvedValueOnce(
          makeCart({ id: 'auth-cart', userId: 'user-1', items: [] }),
        );
      cartRepo.saveItem.mockResolvedValue(undefined);
      cartRepo.deleteCart.mockResolvedValue(undefined);

      await service.mergeCart('user-1', 'session-1');

      expect(cartRepo.saveItem).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'anon-item', cart: authCart }),
      );
      expect(cartRepo.deleteCart).toHaveBeenCalledWith('anon-cart');
    });
  });
});
