import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { PaymentsService } from './payments.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PaymentsService', () => {
  let service: PaymentsService;
  const secret = 'test-webhook-secret';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: PrismaService, useValue: {} },
        { provide: ConfigService, useValue: { getOrThrow: () => secret } },
      ],
    }).compile();

    service = module.get<PaymentsService>(PaymentsService);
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
    const wrongSignature = crypto.createHmac('sha256', 'wrong-secret').update(body).digest('hex');
    expect(service.verifyWebhookSignature(body, wrongSignature)).toBe(false);
  });

  it('rejects a signature that does not match a tampered body', () => {
    const originalBody = Buffer.from(JSON.stringify({ orderId: 'x', status: 'PAID' }));
    const signature = sign(originalBody);
    const tamperedBody = Buffer.from(JSON.stringify({ orderId: 'x', status: 'PAID', amount: 999999 }));
    expect(service.verifyWebhookSignature(tamperedBody, signature)).toBe(false);
  });

  it('accepts a correctly signed request', () => {
    const body = Buffer.from(JSON.stringify({ orderId: 'x', status: 'PAID' }));
    const signature = sign(body);
    expect(service.verifyWebhookSignature(body, signature)).toBe(true);
  });
});
