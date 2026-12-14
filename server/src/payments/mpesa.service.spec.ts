import { ConfigService } from '@nestjs/config';
import { MpesaService } from './mpesa.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MpesaService', () => {
  const configValues: Record<string, string> = {
    DARAJA_ENVIRONMENT: 'sandbox',
    DARAJA_CONSUMER_KEY: 'test-key',
    DARAJA_CONSUMER_SECRET: 'test-secret',
    DARAJA_SHORTCODE: '174379',
    DARAJA_PASSKEY: 'test-passkey',
    DARAJA_CALLBACK_TOKEN: 'a-long-test-callback-token',
    DARAJA_CALLBACK_URL:
      'https://kwamadhe-api.example.com/api/payments/mpesa/callback?token=a-long-test-callback-token',
  };

  const tx = {
    payment: {
      updateMany: jest.fn(),
      findUnique: jest.fn(),
    },
    order: { updateMany: jest.fn() },
  };
  const prisma = {
    checkout: { findFirst: jest.fn() },
    payment: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
      callback(tx),
    ),
  };

  let service: MpesaService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new MpesaService(
      prisma as unknown as PrismaService,
      {
        get: (key: string, fallback?: string) => configValues[key] ?? fallback,
      } as unknown as ConfigService,
    );
  });

  it.each([
    ['0712345678', '254712345678'],
    ['+254 712 345 678', '254712345678'],
    ['712345678', '254712345678'],
    ['0112345678', '254112345678'],
  ])('normalizes Kenyan phone %s', (input, expected) => {
    expect(service.normalizePhone(input)).toBe(expected);
  });

  it('rejects non-Kenyan or malformed phone numbers', () => {
    expect(() => service.normalizePhone('12345')).toThrow(
      'valid Kenyan Safaricom number',
    );
  });

  it('requires the configured callback token', () => {
    expect(service.verifyCallbackToken('a-long-test-callback-token')).toBe(
      true,
    );
    expect(service.verifyCallbackToken('wrong-token')).toBe(false);
    expect(service.verifyCallbackToken(undefined)).toBe(false);
  });

  it('acknowledges callbacks that do not match a known STK request', async () => {
    prisma.payment.findUnique.mockResolvedValue(null);
    await expect(
      service.handleCallback({
        Body: {
          stkCallback: {
            CheckoutRequestID: 'unknown-request',
            ResultCode: 1032,
          },
        },
      }),
    ).resolves.toEqual({ accepted: true, matched: false });
  });

  it('marks a cancelled STK request failed without confirming its orders', async () => {
    prisma.payment.findUnique.mockResolvedValue({
      id: 'payment-1',
      status: 'PROCESSING',
      amount: 100,
      checkoutId: 'checkout-1',
      orderId: null,
      phoneNumber: '254712345678',
    });
    tx.payment.updateMany.mockResolvedValue({ count: 1 });
    await service.handleCallback({
      Body: {
        stkCallback: {
          CheckoutRequestID: 'known-request',
          ResultCode: 1032,
          ResultDesc: 'Request cancelled by user',
        },
      },
    });
    expect(tx.payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'FAILED', resultCode: 1032 }),
      }),
    );
    expect(tx.order.updateMany).not.toHaveBeenCalled();
  });

  it('verifies successful callbacks against Daraja STK Query before confirming orders', async () => {
    prisma.payment.findUnique.mockResolvedValue({
      id: 'payment-2',
      status: 'PROCESSING',
      amount: 100,
      checkoutId: 'checkout-2',
      orderId: null,
      phoneNumber: '254712345678',
    });
    tx.payment.updateMany.mockResolvedValue({ count: 1 });
    tx.payment.findUnique.mockResolvedValue({
      id: 'payment-2',
      checkoutId: 'checkout-2',
      orderId: null,
    });
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ access_token: 'access-token', expires_in: '3600' }),
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ResponseCode: '0',
            ResultCode: '0',
            ResultDesc: 'The service request is processed successfully',
          }),
        ),
      );
    try {
      await service.handleCallback({
        Body: {
          stkCallback: {
            CheckoutRequestID: 'known-success-request',
            ResultCode: 0,
            ResultDesc: 'Success',
            CallbackMetadata: {
              Item: [
                { Name: 'Amount', Value: 100 },
                { Name: 'MpesaReceiptNumber', Value: 'QWE1234567' },
                { Name: 'PhoneNumber', Value: 254712345678 },
              ],
            },
          },
        },
      });
    } finally {
      fetchMock.mockRestore();
    }
    expect(tx.payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'PAID',
          mpesaReceiptNumber: 'QWE1234567',
        }),
      }),
    );
    expect(tx.order.updateMany).toHaveBeenCalledWith({
      where: { checkoutId: 'checkout-2', status: 'PENDING' },
      data: { status: 'CONFIRMED' },
    });
  });

  it('initiates an STK push with the checkout amount and normalized phone', async () => {
    prisma.checkout.findFirst.mockResolvedValue({
      id: 'checkout-1234567890',
      payment: {
        id: 'payment-3',
        method: 'MPESA',
        status: 'PENDING',
        amount: 250,
      },
    });
    prisma.payment.updateMany.mockResolvedValue({ count: 1 });
    prisma.payment.update.mockResolvedValue({
      id: 'payment-3',
      status: 'PROCESSING',
      checkoutRequestId: 'ws_CO_test123',
    });

    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ access_token: 'access-token', expires_in: '3600' }),
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ResponseCode: '0',
            ResponseDescription: 'Success. Request accepted for processing',
            CustomerMessage: 'Success. Request accepted for processing',
            MerchantRequestID: 'merchant-123',
            CheckoutRequestID: 'ws_CO_test123',
          }),
        ),
      );

    try {
      const result = await service.initiateCheckoutPayment(
        'user-1',
        'checkout-1234567890',
        '0712345678',
      );
      expect(result).toEqual(
        expect.objectContaining({
          paymentId: 'payment-3',
          status: 'PROCESSING',
          checkoutRequestId: 'ws_CO_test123',
        }),
      );
      const stkCall = fetchMock.mock.calls[1];
      expect(String(stkCall[0])).toBe(
        'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest',
      );
      const body = JSON.parse(String(stkCall[1]?.body));
      expect(body).toEqual(
        expect.objectContaining({
          BusinessShortCode: '174379',
          Amount: 250,
          PartyA: '254712345678',
          PhoneNumber: '254712345678',
          CallBackURL: configValues.DARAJA_CALLBACK_URL,
          AccountReference: 'KM-checkout12',
        }),
      );
    } finally {
      fetchMock.mockRestore();
    }
  });
});
