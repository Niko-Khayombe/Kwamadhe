import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreatePaymentDto,
  WebhookConfirmationDto,
  AdminUpdatePaymentStatusDto,
} from './dto/payment.dto';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Verifies a webhook request actually came from the payment provider.
   * Real gateways (Stripe, M-Pesa/Daraja) sign their webhook body with a
   * shared secret — this is the generic HMAC-SHA256-over-raw-body version;
   * swap in the provider's specific signature scheme when you wire the real
   * gateway (e.g. Stripe's `stripe-signature` header format).
   */
  verifyWebhookSignature(
    rawBody: Buffer,
    signature: string | undefined,
  ): boolean {
    if (!signature) return false;
    const secret = this.configService.getOrThrow<string>(
      'PAYMENT_WEBHOOK_SECRET',
    );
    const expected = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');
    const expectedBuffer = Buffer.from(expected, 'utf8');
    const signatureBuffer = Buffer.from(signature, 'utf8');
    if (expectedBuffer.length !== signatureBuffer.length) return false;
    return crypto.timingSafeEqual(expectedBuffer, signatureBuffer);
  }

  async create(userId: string, dto: CreatePaymentDto) {
    const order = await this.prisma.order.findUnique({
      where: { id: dto.orderId },
      include: { payment: true },
    });
    if (!order || order.userId !== userId) {
      throw new NotFoundException('Order not found');
    }
    if (order.checkoutId) {
      throw new ConflictException(
        'This order is paid through its combined checkout',
      );
    }
    if (order.payment) {
      throw new ConflictException('This order already has a payment');
    }

    return this.prisma.payment.create({
      data: {
        orderId: order.id,
        amount: order.total,
        method: dto.method,
        status: 'PENDING',
      },
    });
  }

  async findByOrder(userId: string, userRole: string, orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        payment: true,
        checkout: { include: { payment: true } },
      },
    });
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    if (order.userId !== userId && userRole !== 'ADMIN') {
      throw new ForbiddenException('You do not have access to this payment');
    }

    const payment = order.checkout?.payment ?? order.payment;
    if (!payment) {
      throw new NotFoundException(
        'No payment has been created for this order yet',
      );
    }
    return payment;
  }

  /**
   * The ONLY path that marks a payment PAID from an external signal — gated
   * by verifyWebhookSignature in the controller. Confirming a payment also
   * advances the order to CONFIRMED; a failed payment leaves the order as-is
   * so the customer can retry.
   */
  async handleWebhookConfirmation(dto: WebhookConfirmationDto) {
    const hasOrderId = Boolean(dto.orderId);
    const hasCheckoutId = Boolean(dto.checkoutId);

    if (hasOrderId === hasCheckoutId) {
      throw new ConflictException(
        'Provide exactly one of orderId or checkoutId',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const payment = hasCheckoutId
        ? await tx.payment.findUnique({
            where: { checkoutId: dto.checkoutId },
            include: { checkout: { include: { orders: true } } },
          })
        : await tx.payment.findUnique({
            where: { orderId: dto.orderId },
            include: { order: true },
          });

      if (!payment) {
        throw new NotFoundException('No payment found for this reference');
      }

      // Late or duplicate callbacks must not change a paid or refunded payment.
      if (payment.status === 'PAID' || payment.status === 'REFUNDED') {
        return payment;
      }

      const updatedCount = await tx.payment.updateMany({
        where: {
          id: payment.id,
          status: { notIn: ['PAID', 'REFUNDED'] },
        },
        data: {
          status: dto.status,
          ...(dto.providerRef !== undefined
            ? { providerRef: dto.providerRef }
            : {}),
          paidAt: dto.status === 'PAID' ? new Date() : payment.paidAt,
        },
      });

      if (updatedCount.count === 0) {
        return tx.payment.findUniqueOrThrow({
          where: { id: payment.id },
        });
      }

      if (dto.status === 'PAID') {
        if (payment.checkoutId) {
          await tx.order.updateMany({
            where: {
              checkoutId: payment.checkoutId,
              status: 'PENDING',
            },
            data: { status: 'CONFIRMED' },
          });
        } else if (payment.orderId) {
          await tx.order.updateMany({
            where: {
              id: payment.orderId,
              status: 'PENDING',
            },
            data: { status: 'CONFIRMED' },
          });
        }
      }

      return tx.payment.findUniqueOrThrow({
        where: { id: payment.id },
      });
    });
  }

  /**
   * Admin-only manual reconciliation — e.g. confirming an offline/cash
   * payment or processing a refund. Distinct from the webhook path: this is
   * an authenticated staff action, not an unauthenticated claim of "I paid."
   */
  async adminUpdateStatus(paymentId: string, dto: AdminUpdatePaymentStatusDto) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { id: paymentId },
      });
      if (!payment) {
        throw new NotFoundException('Payment not found');
      }

      const updated = await tx.payment.update({
        where: { id: paymentId },
        data: {
          status: dto.status,
          providerRef: dto.providerRef ?? payment.providerRef,
          paidAt: dto.status === 'PAID' ? new Date() : payment.paidAt,
        },
      });

      if (dto.status === 'PAID') {
        if (payment.checkoutId) {
          await tx.order.updateMany({
            where: {
              checkoutId: payment.checkoutId,
              status: 'PENDING',
            },
            data: { status: 'CONFIRMED' },
          });
        } else if (payment.orderId) {
          await tx.order.updateMany({
            where: {
              id: payment.orderId,
              status: 'PENDING',
            },
            data: { status: 'CONFIRMED' },
          });
        }
      }

      return updated;
    });
  }
}
