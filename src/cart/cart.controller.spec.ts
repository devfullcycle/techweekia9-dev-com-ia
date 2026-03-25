import { Test, TestingModule } from '@nestjs/testing';
import { CartController } from './cart.controller.js';
import { CartService, CartResponse } from './cart.service.js';

const mockCartService = () => ({
  getCart: jest.fn(),
  addItem: jest.fn(),
  updateItem: jest.fn(),
  removeItem: jest.fn(),
  clearCart: jest.fn(),
  mergeCart: jest.fn(),
});

function makeCartResponse(overrides: Partial<CartResponse> = {}): CartResponse {
  return { id: 'cart-uuid', items: [], total: 0, ...overrides };
}

function makeRequest(sessionId?: string): any {
  return { headers: sessionId ? { 'x-session-id': sessionId } : {} };
}

describe('CartController', () => {
  let controller: CartController;
  let service: ReturnType<typeof mockCartService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CartController],
      providers: [{ provide: CartService, useFactory: mockCartService }],
    }).compile();

    controller = module.get(CartController);
    service = module.get(CartService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getCart', () => {
    it('should delegate to service with userId when JWT user is present', async () => {
      const cartResponse = makeCartResponse();
      service.getCart.mockResolvedValue(cartResponse);
      const user = { id: 'user-1', email: 'test@test.com', role: 'customer' };

      const result = await controller.getCart(user as any, makeRequest());

      expect(service.getCart).toHaveBeenCalledWith('user-1', undefined);
      expect(result).toBe(cartResponse);
    });

    it('should delegate to service with sessionId when no JWT user', async () => {
      const cartResponse = makeCartResponse();
      service.getCart.mockResolvedValue(cartResponse);

      const result = await controller.getCart(
        undefined,
        makeRequest('session-abc'),
      );

      expect(service.getCart).toHaveBeenCalledWith(undefined, 'session-abc');
      expect(result).toBe(cartResponse);
    });
  });

  describe('addItem', () => {
    it('should delegate to service with userId and return cart', async () => {
      const cartResponse = makeCartResponse();
      service.addItem.mockResolvedValue(cartResponse);
      const user = { id: 'user-1', email: 'test@test.com', role: 'customer' };
      const dto = { productId: 'prod-uuid', quantity: 2 };

      const result = await controller.addItem(
        dto as any,
        user as any,
        makeRequest(),
      );

      expect(service.addItem).toHaveBeenCalledWith(dto, 'user-1', undefined);
      expect(result).toBe(cartResponse);
    });

    it('should delegate to service with sessionId for anonymous user', async () => {
      const cartResponse = makeCartResponse();
      service.addItem.mockResolvedValue(cartResponse);
      const dto = { productId: 'prod-uuid', quantity: 1 };

      const result = await controller.addItem(
        dto as any,
        undefined,
        makeRequest('session-1'),
      );

      expect(service.addItem).toHaveBeenCalledWith(dto, undefined, 'session-1');
      expect(result).toBe(cartResponse);
    });
  });

  describe('updateItem', () => {
    it('should delegate to service with itemId, dto, and userId', async () => {
      const cartResponse = makeCartResponse();
      service.updateItem.mockResolvedValue(cartResponse);
      const user = { id: 'user-1', email: 'test@test.com', role: 'customer' };
      const dto = { quantity: 5 };

      const result = await controller.updateItem(
        'item-1',
        dto as any,
        user as any,
        makeRequest(),
      );

      expect(service.updateItem).toHaveBeenCalledWith(
        'item-1',
        dto,
        'user-1',
        undefined,
      );
      expect(result).toBe(cartResponse);
    });

    it('should pass sessionId for anonymous user', async () => {
      const cartResponse = makeCartResponse();
      service.updateItem.mockResolvedValue(cartResponse);
      const dto = { quantity: 3 };

      await controller.updateItem(
        'item-1',
        dto as any,
        undefined,
        makeRequest('session-1'),
      );

      expect(service.updateItem).toHaveBeenCalledWith(
        'item-1',
        dto,
        undefined,
        'session-1',
      );
    });
  });

  describe('removeItem', () => {
    it('should delegate to service and return void', async () => {
      service.removeItem.mockResolvedValue(undefined);
      const user = { id: 'user-1', email: 'test@test.com', role: 'customer' };

      await controller.removeItem('item-1', user as any, makeRequest());

      expect(service.removeItem).toHaveBeenCalledWith(
        'item-1',
        'user-1',
        undefined,
      );
    });

    it('should pass sessionId for anonymous user', async () => {
      service.removeItem.mockResolvedValue(undefined);

      await controller.removeItem(
        'item-1',
        undefined,
        makeRequest('session-1'),
      );

      expect(service.removeItem).toHaveBeenCalledWith(
        'item-1',
        undefined,
        'session-1',
      );
    });
  });

  describe('clearCart', () => {
    it('should delegate to service with userId', async () => {
      service.clearCart.mockResolvedValue(undefined);
      const user = { id: 'user-1', email: 'test@test.com', role: 'customer' };

      await controller.clearCart(user as any, makeRequest());

      expect(service.clearCart).toHaveBeenCalledWith('user-1', undefined);
    });

    it('should delegate to service with sessionId for anonymous user', async () => {
      service.clearCart.mockResolvedValue(undefined);

      await controller.clearCart(undefined, makeRequest('session-1'));

      expect(service.clearCart).toHaveBeenCalledWith(undefined, 'session-1');
    });
  });

  describe('mergeCart', () => {
    it('should delegate to service with userId and sessionId', async () => {
      const cartResponse = makeCartResponse();
      service.mergeCart.mockResolvedValue(cartResponse);
      const user = { id: 'user-1', email: 'test@test.com', role: 'customer' };
      const dto = { sessionId: 'anon-session' };

      const result = await controller.mergeCart(dto as any, user as any);

      expect(service.mergeCart).toHaveBeenCalledWith('user-1', 'anon-session');
      expect(result).toBe(cartResponse);
    });
  });
});
