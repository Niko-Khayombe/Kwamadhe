import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { CouponsService } from './coupons.service';
import { PrismaService } from '../prisma/prisma.service';

describe('CouponsService', () => {
  let service: CouponsService;
  let prisma: { coupon: { findUnique: jest.Mock } };

  beforeEach(async () => {
    prisma = { coupon: { findUnique: jest.fn() } };

    const module: TestingModule = await Test.createTestingModule({
      providers: [CouponsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<CouponsService>(CouponsService);
  });

  function baseCoupon(overrides: Record<string, unknown> = {}) {
    return {
      id: 'coupon-1',
      code: 'WELCOME10',
      discountType: 'PERCENTAGE',
      discountValue: 10,
      minimumOrder: 500,
      maximumDiscount: 300,
      usageLimit: 100,
      timesUsed: 0,
      isActive: true,
      expiresAt: null,
      ...overrides,
    };
  }

  it('throws NotFoundException for a coupon that does not exist', async () => {
    prisma.coupon.findUnique.mockResolvedValue(null);
    await expect(service.validate('MISSING', 1000)).rejects.toThrow(NotFoundException);
  });

  it('throws NotFoundException for an inactive coupon', async () => {
    prisma.coupon.findUnique.mockResolvedValue(baseCoupon({ isActive: false }));
    await expect(service.validate('WELCOME10', 1000)).rejects.toThrow(NotFoundException);
  });

  it('throws BadRequestException for an expired coupon', async () => {
    prisma.coupon.findUnique.mockResolvedValue(baseCoupon({ expiresAt: new Date('2020-01-01') }));
    await expect(service.validate('WELCOME10', 1000)).rejects.toThrow(BadRequestException);
  });

  it('throws BadRequestException once the usage limit is reached', async () => {
    prisma.coupon.findUnique.mockResolvedValue(baseCoupon({ usageLimit: 5, timesUsed: 5 }));
    await expect(service.validate('WELCOME10', 1000)).rejects.toThrow(BadRequestException);
  });

  it('throws BadRequestException below the minimum order', async () => {
    prisma.coupon.findUnique.mockResolvedValue(baseCoupon({ minimumOrder: 500 }));
    await expect(service.validate('WELCOME10', 100)).rejects.toThrow(BadRequestException);
  });

  it('calculates a percentage discount correctly', async () => {
    prisma.coupon.findUnique.mockResolvedValue(baseCoupon({ discountValue: 10, maximumDiscount: undefined }));
    const result = await service.validate('WELCOME10', 1000);
    expect(result.discount).toBe(100); // 10% of 1000
  });

  it('caps a percentage discount at maximumDiscount', async () => {
    prisma.coupon.findUnique.mockResolvedValue(baseCoupon({ discountValue: 50, maximumDiscount: 100 }));
    const result = await service.validate('WELCOME10', 1000);
    expect(result.discount).toBe(100); // would be 500, capped to 100
  });

  it('applies a fixed-amount discount correctly', async () => {
    prisma.coupon.findUnique.mockResolvedValue(
      baseCoupon({ discountType: 'FIXED_AMOUNT', discountValue: 150, maximumDiscount: undefined }),
    );
    const result = await service.validate('FREESHIP', 1000);
    expect(result.discount).toBe(150);
  });

  it('never lets the discount exceed the subtotal', async () => {
    prisma.coupon.findUnique.mockResolvedValue(
      baseCoupon({
        discountType: 'FIXED_AMOUNT',
        discountValue: 500,
        minimumOrder: 0,
        maximumDiscount: undefined,
      }),
    );
    const result = await service.validate('BIGDISCOUNT', 300);
    expect(result.discount).toBe(300); // clamped to subtotal, not 500
  });
});
