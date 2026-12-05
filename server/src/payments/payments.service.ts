import { Injectable, NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import * as crypto from 'crypto';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePaymentDto, WebhookConfirmationDto, AdminUpdatePaymentStatusDto } from './dto/payment.dto';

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
  verifyWebhookSignature(rawBody: Buffer, signature: string | undefined): boolean {
    if (!signature) return false;
    const secret = this.configService.getOrThrow<string>('PAYMENT_WEBHOOK_SECRET');
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const expectedBuffer = Buffer.from(expected, 'utf8');
    const signatureBuffer = Buffer.from(signature, 'utf8');
    if (expectedBuffer.length !== signatureBuffer.length) return false;
    return crypto.timingSafeEqual(expectedBuffer, signatureBuffer);
  }

  async create(userId: string, dto: CreatePaymentDto) {
    const order = await this.prisma.order.findUnique({ where: { id: dto.orderId }, include: { payment: true } });
    if (!order || order.userId !== userId) {
      throw new NotFoundException('Order not found');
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
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { payment: true } });
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    if (order.userId !== userId && userRole !== 'ADMIN') {
      throw new ForbiddenException('You do not have access to this payment');
    }
    if (!order.payment) {
      throw new NotFoundException('No payment has been created for this order yet');
    }
    return order.payment;
  }

  /**
   * The ONLY path that marks a payment PAID from an external signal — gated
   * by verifyWebhookSignature in the controller. Confirming a payment also
   * advances the order to CONFIRMED; a failed payment leaves the order as-is
   * so the customer can retry.
   */
  async handleWebhookConfirmation(dto: WebhookConfirmationDto) {
    const order = await this.prisma.order.findUnique({ where: { id: dto.orderId }, include: { payment: true } });
    if (!order || !order.payment) {
      throw new NotFoundException('No payment found for this order');
    }

    const payment = await this.prisma.payment.update({
      where: { id: order.payment.id },
      data: {
        status: dto.status,
        providerRef: dto.providerRef,
        paidAt: dto.status === 'PAID' ? new Date() : order.payment.paidAt,
      },
    });

    if (dto.status === 'PAID' && order.status === 'PENDING') {
      await this.prisma.order.update({ where: { id: order.id }, data: { status: 'CONFIRMED' } });
    }

    return payment;
  }

  /**
   * Admin-only manual reconciliation — e.g. confirming an offline/cash
   * payment or processing a refund. Distinct from the webhook path: this is
   * an authenticated staff action, not an unauthenticated claim of "I paid."
   */
  async adminUpdateStatus(paymentId: string, dto: AdminUpdatePaymentStatusDto) {
    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    const updated = await this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: dto.status,
        providerRef: dto.providerRef ?? payment.providerRef,
        paidAt: dto.status === 'PAID' ? new Date() : payment.paidAt,
      },
    });

    if (dto.status === 'PAID') {
      const order = await this.prisma.order.findUnique({ where: { id: payment.orderId } });
      if (order?.status === 'PENDING') {
        await this.prisma.order.update({ where: { id: order.id }, data: { status: 'CONFIRMED' } });
      }
    }

    return updated;
  }
}
