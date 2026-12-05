import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Coupon, Prisma } from '@prisma/client';
import { CreateCouponDto, UpdateCouponDto } from './dto/coupon.dto';

export interface CouponValidationResult {
  coupon: Coupon;
  discount: number;
}

@Injectable()
export class CouponsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Validates a coupon against the given subtotal and returns the discount
   * amount. Never trust a discount value sent from the frontend — this is
   * the only place discount math happens.
   */
  async validate(code: string, subtotal: number): Promise<CouponValidationResult> {
    const coupon = await this.prisma.coupon.findUnique({ where: { code: code.toUpperCase() } });
    if (!coupon || !coupon.isActive) {
      throw new NotFoundException('Coupon not found or inactive');
    }
    if (coupon.expiresAt && coupon.expiresAt < new Date()) {
      throw new BadRequestException('This coupon has expired');
    }
    if (coupon.usageLimit !== null && coupon.timesUsed >= coupon.usageLimit) {
      throw new BadRequestException('This coupon has reached its usage limit');
    }
    const minimumOrder = coupon.minimumOrder ? Number(coupon.minimumOrder) : 0;
    if (subtotal < minimumOrder) {
      throw new BadRequestException(`This coupon requires a minimum order of KES ${minimumOrder}`);
    }

    let discount: number;
    if (coupon.discountType === 'PERCENTAGE') {
      discount = (subtotal * Number(coupon.discountValue)) / 100;
    } else {
      discount = Number(coupon.discountValue);
    }

    const maximumDiscount = coupon.maximumDiscount ? Number(coupon.maximumDiscount) : undefined;
    if (maximumDiscount !== undefined) {
      discount = Math.min(discount, maximumDiscount);
    }
    discount = Math.min(discount, subtotal);
    discount = Math.round(discount * 100) / 100;

    return { coupon, discount };
  }

  async incrementUsage(couponId: string) {
    await this.prisma.coupon.update({ where: { id: couponId }, data: { timesUsed: { increment: 1 } } });
  }

  // Admin management — spec section 17/21 groups coupon CRUD under the admin dashboard.
  findAll() {
    return this.prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async create(dto: CreateCouponDto) {
    try {
      return await this.prisma.coupon.create({
        data: { ...dto, code: dto.code.toUpperCase() },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A coupon with this code already exists');
      }
      throw error;
    }
  }

  async update(id: string, dto: UpdateCouponDto) {
    const exists = await this.prisma.coupon.findUnique({ where: { id }, select: { id: true } });
    if (!exists) {
      throw new NotFoundException('Coupon not found');
    }
    return this.prisma.coupon.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    const exists = await this.prisma.coupon.findUnique({ where: { id }, select: { id: true } });
    if (!exists) {
      throw new NotFoundException('Coupon not found');
    }
    await this.prisma.coupon.delete({ where: { id } });
    return { id };
  }
}
