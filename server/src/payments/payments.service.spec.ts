import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { PaymentsService } from './payments.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PaymentsService', () => {
  let service: PaymentsService;
  const secret = 'test-webhook-secret';

  const tx = {
    payment: {
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      updateMany: jest.fn(),
      update: jest.fn(),
    },
    order: {
      updateMany: jest.fn(),
    },
  };

  const prisma = {
    $transaction: jest.fn(),
    order: {
      findUnique: jest.fn(),
    },
    payment: {
      create: jest.fn(),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();

    prisma.$transaction.mockImplementation(
      (callback: (transaction: typeof tx) => unknown) => callback(tx),
    );

    service = new PaymentsService(
      prisma as unknown as PrismaService,
      { getOrThrow: () => secret } as unknown as ConfigService,
    );
  });

  function sign(body: Buffer): string {
    return crypto.createHmac('sha256', secret).update(body).digest('hex');
  }

  it('rejects a request with no signature at all', () => {
    const body = Buffer.from(JSON.stringify({ orderId: 'x', status: 'PAID' }));
    expect(service.verifyWebhookSignature(body, undefined)).toBe(false);
  });

  it('rejects a signature computed with the wrong secret', () => {
    const body = Buffer.from(JSON.stringify({ orderId: 'x', status: 'PAID' }));
    const wrongSignature = crypto
      .createHmac('sha256', 'wrong-secret')
      .update(body)
      .digest('hex');

    expect(service.verifyWebhookSignature(body, wrongSignature)).toBe(false);
  });

  it('rejects a signature that does not match a tampered body', () => {
    const originalBody = Buffer.from(
      JSON.stringify({ orderId: 'x', status: 'PAID' }),
    );
    const signature = sign(originalBody);
    const tamperedBody = Buffer.from(
      JSON.stringify({ orderId: 'x', status: 'PAID', amount: 999999 }),
    );

    expect(service.verifyWebhookSignature(tamperedBody, signature)).toBe(false);
  });

  it('accepts a correctly signed request', () => {
    const body = Buffer.from(JSON.stringify({ orderId: 'x', status: 'PAID' }));
    expect(service.verifyWebhookSignature(body, sign(body))).toBe(true);
  });

  it('rejects a webhook that supplies neither orderId nor checkoutId', async () => {
    await expect(
      service.handleWebhookConfirmation({ status: 'PAID' } as any),
    ).rejects.toThrow('Provide exactly one of orderId or checkoutId');

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects a webhook that supplies both orderId and checkoutId', async () => {
    await expect(
      service.handleWebhookConfirmation({
        orderId: 'order-1',
        checkoutId: 'checkout-1',
        status: 'PAID',
      } as any),
    ).rejects.toThrow('Provide exactly one of orderId or checkoutId');

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('confirms every pending order in a checkout when its payment is paid', async () => {
    const payment = {
      id: 'payment-1',
      checkoutId: 'checkout-1',
      orderId: null,
      status: 'PENDING',
    };

    tx.payment.findUnique.mockResolvedValue(payment);
    tx.payment.updateMany.mockResolvedValue({ count: 1 });
    tx.payment.findUniqueOrThrow.mockResolvedValue({
      ...payment,
      status: 'PAID',
    });

    const result = await service.handleWebhookConfirmation({
      checkoutId: 'checkout-1',
      status: 'PAID',
      providerRef: 'gateway-ref-1',
    } as any);

    expect(tx.payment.findUnique).toHaveBeenCalledWith({
      where: { checkoutId: 'checkout-1' },
      include: { checkout: { include: { orders: true } } },
    });
    expect(tx.payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'payment-1',
          status: { notIn: ['PAID', 'REFUNDED'] },
        },
        data: expect.objectContaining({
          status: 'PAID',
          providerRef: 'gateway-ref-1',
        }),
      }),
    );
    expect(tx.order.updateMany).toHaveBeenCalledWith({
      where: { checkoutId: 'checkout-1', status: 'PENDING' },
      data: { status: 'CONFIRMED' },
    });
    expect(result.status).toBe('PAID');
  });

  it('does not change orders when a checkout payment fails', async () => {
    tx.payment.findUnique.mockResolvedValue({
      id: 'payment-1',
      checkoutId: 'checkout-1',
      orderId: null,
      status: 'PENDING',
    });
    tx.payment.updateMany.mockResolvedValue({ count: 1 });
    tx.payment.findUniqueOrThrow.mockResolvedValue({
      id: 'payment-1',
      status: 'FAILED',
    });

    await service.handleWebhookConfirmation({
      checkoutId: 'checkout-1',
      status: 'FAILED',
    } as any);

    expect(tx.order.updateMany).not.toHaveBeenCalled();
  });

  it('confirms a legacy pending order when its payment is paid', async () => {
    tx.payment.findUnique.mockResolvedValue({
      id: 'payment-legacy',
      orderId: 'order-legacy',
      checkoutId: null,
      status: 'PENDING',
    });
    tx.payment.updateMany.mockResolvedValue({ count: 1 });
    tx.payment.findUniqueOrThrow.mockResolvedValue({
      id: 'payment-legacy',
      status: 'PAID',
    });

    await service.handleWebhookConfirmation({
      orderId: 'order-legacy',
      status: 'PAID',
    } as any);

    expect(tx.payment.findUnique).toHaveBeenCalledWith({
      where: { orderId: 'order-legacy' },
      include: { order: true },
    });
    expect(tx.order.updateMany).toHaveBeenCalledWith({
      where: { id: 'order-legacy', status: 'PENDING' },
      data: { status: 'CONFIRMED' },
    });
  });

  it('does not downgrade a payment already marked PAID', async () => {
    const paidPayment = {
      id: 'payment-1',
      checkoutId: 'checkout-1',
      orderId: null,
      status: 'PAID',
    };
    tx.payment.findUnique.mockResolvedValue(paidPayment);

    const result = await service.handleWebhookConfirmation({
      checkoutId: 'checkout-1',
      status: 'FAILED',
    } as any);

    expect(result).toBe(paidPayment);
    expect(tx.payment.updateMany).not.toHaveBeenCalled();
    expect(tx.order.updateMany).not.toHaveBeenCalled();
  });

  it('does not confirm orders if the payment update loses a race', async () => {
    tx.payment.findUnique.mockResolvedValue({
      id: 'payment-1',
      checkoutId: 'checkout-1',
      orderId: null,
      status: 'PENDING',
    });
    tx.payment.updateMany.mockResolvedValue({ count: 0 });
    tx.payment.findUniqueOrThrow.mockResolvedValue({
      id: 'payment-1',
      status: 'PAID',
    });

    await service.handleWebhookConfirmation({
      checkoutId: 'checkout-1',
      status: 'FAILED',
    } as any);

    expect(tx.order.updateMany).not.toHaveBeenCalled();
  });

  it('returns the combined checkout payment when looking up by order', async () => {
    const checkoutPayment = {
      id: 'payment-checkout',
      checkoutId: 'checkout-1',
      status: 'PENDING',
    };

    prisma.order.findUnique.mockResolvedValue({
      id: 'order-1',
      userId: 'user-1',
      payment: null,
      checkout: { payment: checkoutPayment },
    });

    const result = await service.findByOrder('user-1', 'CUSTOMER', 'order-1');

    expect(result).toBe(checkoutPayment);
  });

  it('confirms all pending checkout orders during admin reconciliation', async () => {
    tx.payment.findUnique.mockResolvedValue({
      id: 'payment-1',
      checkoutId: 'checkout-1',
      orderId: null,
      status: 'PENDING',
      providerRef: null,
      paidAt: null,
    });
    tx.payment.update.mockResolvedValue({
      id: 'payment-1',
      checkoutId: 'checkout-1',
      status: 'PAID',
    });

    const result = await service.adminUpdateStatus('payment-1', {
      status: 'PAID',
      providerRef: 'manual-ref',
    });

    expect(tx.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'payment-1' },
        data: expect.objectContaining({
          status: 'PAID',
          providerRef: 'manual-ref',
        }),
      }),
    );
    expect(tx.order.updateMany).toHaveBeenCalledWith({
      where: { checkoutId: 'checkout-1', status: 'PENDING' },
      data: { status: 'CONFIRMED' },
    });
    expect(result.status).toBe('PAID');
  });

  it('rejects separate payment creation for an order linked to a checkout', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: 'order-1',
      userId: 'user-1',
      checkoutId: 'checkout-1',
      payment: null,
    });

    await expect(
      service.create('user-1', {
        orderId: 'order-1',
        method: 'MPESA',
      }),
    ).rejects.toThrow('This order is paid through its combined checkout');

    expect(prisma.payment.create).not.toHaveBeenCalled();
  });

  it('does not change a payment already marked REFUNDED', async () => {
    const refundedPayment = {
      id: 'payment-1',
      checkoutId: 'checkout-1',
      orderId: null,
      status: 'REFUNDED',
    };
    tx.payment.findUnique.mockResolvedValue(refundedPayment);

    const result = await service.handleWebhookConfirmation({
      checkoutId: 'checkout-1',
      status: 'PAID',
    } as any);

    expect(result).toBe(refundedPayment);
    expect(tx.payment.updateMany).not.toHaveBeenCalled();
    expect(tx.order.updateMany).not.toHaveBeenCalled();
  });
});
