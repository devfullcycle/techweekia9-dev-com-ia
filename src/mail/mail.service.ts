import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { MailerService } from '@nestjs-modules/mailer';
import { ConfigService } from '@nestjs/config';

export interface UserRegisteredPayload {
  name: string;
  email: string;
}

export interface PasswordResetRequestedPayload {
  email: string;
  rawToken: string;
}

export interface OrderConfirmedPayload {
  email: string;
  order: {
    id: string;
    items: Array<{ name: string; quantity: number; price: number }>;
    subtotal: number;
    shipping: number;
    total: number;
  };
}

export interface OrderShippedPayload {
  email: string;
  orderId: string;
}

export interface OrderDeliveredPayload {
  email: string;
  orderId: string;
}

@Injectable()
export class MailService {
  constructor(
    private readonly mailerService: MailerService,
    private readonly configService: ConfigService,
  ) {}

  @OnEvent('user.registered')
  async onUserRegistered(payload: UserRegisteredPayload): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: payload.email,
        subject: 'Bem-vindo ao FullCycle Mercadinho!',
        template: 'welcome',
        context: { name: payload.name },
      });
    } catch {
      // Email failure must never interrupt main flow
    }
  }

  @OnEvent('password.reset.requested')
  async onPasswordResetRequested(
    payload: PasswordResetRequestedPayload,
  ): Promise<void> {
    try {
      const appUrl = this.configService.get<string>('APP_URL');
      const resetUrl = `${appUrl}/auth/reset-password?token=${payload.rawToken}`;
      await this.mailerService.sendMail({
        to: payload.email,
        subject: 'Redefinição de senha — FullCycle Mercadinho',
        template: 'password-reset',
        context: { resetUrl },
      });
    } catch {
      // Email failure must never interrupt main flow
    }
  }

  @OnEvent('order.confirmed')
  async onOrderConfirmed(payload: OrderConfirmedPayload): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: payload.email,
        subject: 'Pedido confirmado — FullCycle Mercadinho',
        template: 'order-confirmation',
        context: { order: payload.order },
      });
    } catch {
      // Email failure must never interrupt main flow
    }
  }

  @OnEvent('order.shipped')
  async onOrderShipped(payload: OrderShippedPayload): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: payload.email,
        subject: 'Seu pedido foi despachado — FullCycle Mercadinho',
        template: 'order-shipped',
        context: { orderId: payload.orderId },
      });
    } catch {
      // Email failure must never interrupt main flow
    }
  }

  @OnEvent('order.delivered')
  async onOrderDelivered(payload: OrderDeliveredPayload): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: payload.email,
        subject: 'Seu pedido foi entregue — FullCycle Mercadinho',
        template: 'order-delivered',
        context: { orderId: payload.orderId },
      });
    } catch {
      // Email failure must never interrupt main flow
    }
  }
}
