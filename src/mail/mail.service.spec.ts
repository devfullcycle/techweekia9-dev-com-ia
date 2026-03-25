import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { MailerService } from '@nestjs-modules/mailer';
import { MailService } from './mail.service.js';

const mockMailerService = () => ({
  sendMail: jest.fn(),
});

const mockConfigService = () => ({
  get: jest.fn((key: string) => {
    const map: Record<string, string> = {
      APP_URL: 'http://localhost:3000',
    };
    return map[key];
  }),
});

describe('MailService', () => {
  let service: MailService;
  let mailerService: ReturnType<typeof mockMailerService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MailService,
        { provide: MailerService, useFactory: mockMailerService },
        { provide: ConfigService, useFactory: mockConfigService },
      ],
    }).compile();

    service = module.get(MailService);
    mailerService = module.get(MailerService);
  });

  describe('onUserRegistered (user.registered)', () => {
    it('should send welcome email with correct template and recipient', async () => {
      mailerService.sendMail.mockResolvedValue(undefined);

      await service.onUserRegistered({
        name: 'Alice',
        email: 'alice@test.com',
      });

      expect(mailerService.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'alice@test.com',
          template: 'welcome',
          context: { name: 'Alice' },
        }),
      );
    });

    it('should silently catch MailerService exceptions', async () => {
      mailerService.sendMail.mockRejectedValue(new Error('SMTP error'));

      await expect(
        service.onUserRegistered({ name: 'Alice', email: 'alice@test.com' }),
      ).resolves.toBeUndefined();
    });
  });

  describe('onPasswordResetRequested (password.reset.requested)', () => {
    it('should send password-reset email with URL containing the token', async () => {
      mailerService.sendMail.mockResolvedValue(undefined);

      await service.onPasswordResetRequested({
        email: 'alice@test.com',
        rawToken: 'abc123',
      });

      expect(mailerService.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'alice@test.com',
          template: 'password-reset',
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          context: expect.objectContaining({
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            resetUrl: expect.stringContaining('abc123'),
          }),
        }),
      );
    });

    it('should silently catch MailerService exceptions', async () => {
      mailerService.sendMail.mockRejectedValue(new Error('SMTP error'));

      await expect(
        service.onPasswordResetRequested({
          email: 'alice@test.com',
          rawToken: 'token',
        }),
      ).resolves.toBeUndefined();
    });
  });

  describe('onOrderConfirmed (order.confirmed)', () => {
    const orderPayload = {
      email: 'alice@test.com',
      order: {
        id: 'order-1',
        items: [{ name: 'Product A', quantity: 2, price: 50 }],
        subtotal: 100,
        shipping: 10,
        total: 110,
      },
    };

    it('should send order-confirmation email with items and values in context', async () => {
      mailerService.sendMail.mockResolvedValue(undefined);

      await service.onOrderConfirmed(orderPayload);

      expect(mailerService.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'alice@test.com',
          template: 'order-confirmation',
          context: { order: orderPayload.order },
        }),
      );
    });

    it('should silently catch MailerService exceptions', async () => {
      mailerService.sendMail.mockRejectedValue(new Error('SMTP error'));

      await expect(
        service.onOrderConfirmed(orderPayload),
      ).resolves.toBeUndefined();
    });
  });

  describe('onOrderShipped (order.shipped)', () => {
    it('should send order-shipped email', async () => {
      mailerService.sendMail.mockResolvedValue(undefined);

      await service.onOrderShipped({
        email: 'alice@test.com',
        orderId: 'order-1',
      });

      expect(mailerService.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'alice@test.com',
          template: 'order-shipped',
          context: { orderId: 'order-1' },
        }),
      );
    });

    it('should silently catch MailerService exceptions', async () => {
      mailerService.sendMail.mockRejectedValue(new Error('SMTP error'));

      await expect(
        service.onOrderShipped({ email: 'alice@test.com', orderId: 'order-1' }),
      ).resolves.toBeUndefined();
    });
  });

  describe('onOrderDelivered (order.delivered)', () => {
    it('should send order-delivered email', async () => {
      mailerService.sendMail.mockResolvedValue(undefined);

      await service.onOrderDelivered({
        email: 'alice@test.com',
        orderId: 'order-1',
      });

      expect(mailerService.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'alice@test.com',
          template: 'order-delivered',
          context: { orderId: 'order-1' },
        }),
      );
    });

    it('should silently catch MailerService exceptions', async () => {
      mailerService.sendMail.mockRejectedValue(new Error('SMTP error'));

      await expect(
        service.onOrderDelivered({
          email: 'alice@test.com',
          orderId: 'order-1',
        }),
      ).resolves.toBeUndefined();
    });
  });
});
