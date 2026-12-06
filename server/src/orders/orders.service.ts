import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CouponsService } from '../coupons/coupons.service';
import { CreateOrderDto, UpdateOrderStatusDto } from './dto/order.dto';
import type { AuthenticatedUser } from '../auth/jwt.strategy';
import { TAX_RATE } from '../common/pricing.constants';
import { OrderStatus, RestaurantPermission } from '@prisma/client';
import { RestaurantMembershipsService } from '../restaurant-memberships/restaurant-memberships.service';

const CANCELLABLE_STATUSES: OrderStatus[] = ['PENDING', 'CONFIRMED'];

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly couponsService: CouponsService,
    private readonly membershipsService: RestaurantMembershipsService,
  ) {}

  private generateOrderNumber(): string {
    const suffix = Math.floor(10000 + Math.random() * 90000);
    return `FO-${suffix}`;
  }

  async create(userId: string, dto: CreateOrderDto, idempotencyKey?: string) {
    // Duplicate-order protection: if this idempotency key already produced an
    // order, return that order instead of creating a second one.
    if (idempotencyKey) {
      const existing = await this.prisma.order.findUnique({
        where: { idempotencyKey },
        include: { items: { include: { food: true } }, address: true },
      });
      if (existing) {
        return existing;
      }
    }

    const cart = await this.prisma.cart.findUnique({
      where: { userId },
      include: {
        items: { include: { food: { include: { restaurant: true } } } },
      },
    });
    if (!cart || cart.items.length === 0) {
      throw new BadRequestException('Your cart is empty');
    }

    const address = await this.prisma.address.findUnique({
      where: { id: dto.addressId },
    });
    if (!address || address.userId !== userId) {
      throw new NotFoundException('Delivery address not found');
    }

    const unavailable = cart.items.find((item) => !item.food.isAvailable);
    if (unavailable) {
      throw new BadRequestException(
        `"${unavailable.food.name}" is no longer available. Please remove it from your cart.`,
      );
    }

    const restaurant = cart.items[0].food.restaurant;
    const subtotal = cart.items.reduce(
      (sum, item) => sum + Number(item.food.price) * item.quantity,
      0,
    );
    const deliveryFee = Number(restaurant.deliveryFee);

    let discount = 0;
    let couponId: string | undefined;
    if (dto.couponCode) {
      const { coupon, discount: validatedDiscount } =
        await this.couponsService.validate(dto.couponCode, subtotal);
      discount = validatedDiscount;
      couponId = coupon.id;
    }

    const tax = Math.round(subtotal * TAX_RATE * 100) / 100;
    const total = Math.max(
      0,
      Math.round((subtotal - discount + tax + deliveryFee) * 100) / 100,
    );

    const order = await this.prisma.$transaction(async (tx) => {
      let created: any;
      // Order numbers are randomly generated and unique — retry on the rare collision.
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          created = await tx.order.create({
            data: {
              orderNumber: this.generateOrderNumber(),
              userId,
              restaurantId: restaurant.id,
              addressId: address.id,
              couponId,
              idempotencyKey,
              subtotal,
              deliveryFee,
              tax,
              discount,
              total,
              items: {
                create: cart.items.map((item) => ({
                  foodId: item.foodId,
                  quantity: item.quantity,
                  price: item.food.price,
                })),
              },
            },
            include: { items: { include: { food: true } }, address: true },
          });
          break;
        } catch (error) {
          const isUniqueViolation =
            typeof error === 'object' &&
            error !== null &&
            (error as { code?: string }).code === 'P2002';
          if (!isUniqueViolation || attempt === 4) {
            throw error;
          }
        }
      }

      if (couponId) {
        await tx.coupon.update({
          where: { id: couponId },
          data: { timesUsed: { increment: 1 } },
        });
      }
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

      return created!;
    });

    return order;
  }

  async findAllForUser(userId: string) {
    return this.prisma.order.findMany({
      where: { userId },
      include: { items: { include: { food: true } }, restaurant: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: string, userRole: string, id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        items: { include: { food: true, review: true } },
        address: true,
        restaurant: true,
        payment: true,
      },
    });
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    if (order.userId !== userId && userRole !== 'ADMIN') {
      throw new ForbiddenException('You do not have access to this order');
    }
    return order;
  }

  async findAllForRestaurant(
    user: AuthenticatedUser,
    restaurantId: string,
  ) {
    return this.membershipsService.withPermission(
      user,
      restaurantId,
      RestaurantPermission.MANAGE_ORDERS,
      (tx) =>
        tx.order.findMany({
          where: { restaurantId },
          include: {
            items: { include: { food: true } },
            address: {
              select: {
                fullName: true,
                phone: true,
                county: true,
                city: true,
                street: true,
                buildingHouse: true,
                deliveryInstructions: true,
              },
            },
            payment: {
              select: {
                status: true,
                amount: true,
                method: true,
                paidAt: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
    );
  }

  async updateRestaurantOrderStatus(
    user: AuthenticatedUser,
    restaurantId: string,
    orderId: string,
    dto: UpdateOrderStatusDto,
  ) {
    const allowedTransitions: Partial<Record<OrderStatus, OrderStatus[]>> = {
      PENDING: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
      CONFIRMED: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
      PREPARING: [OrderStatus.READY],
    };

    return this.membershipsService.withPermission(
      user,
      restaurantId,
      RestaurantPermission.MANAGE_ORDERS,
      async (tx) => {
        const order = await tx.order.findFirst({
          where: { id: orderId, restaurantId },
          select: { id: true, status: true },
        });

        if (!order) {
          throw new NotFoundException('Order not found');
        }

        const allowed = allowedTransitions[order.status] ?? [];

        if (!allowed.includes(dto.status)) {
          throw new BadRequestException(
            `Order cannot move from ${order.status} to ${dto.status}`,
          );
        }

        const updateResult = await tx.order.updateMany({
          where: {
            id: orderId,
            restaurantId,
            status: order.status,
          },
          data: { status: dto.status },
        });

        if (updateResult.count !== 1) {
          throw new ConflictException(
            'Order status changed before this update. Please refresh and try again.',
          );
        }

        return tx.order.findFirst({
          where: { id: orderId, restaurantId },
          include: {
            items: { include: { food: true } },
            address: {
              select: {
                fullName: true,
                phone: true,
                county: true,
                city: true,
                street: true,
                buildingHouse: true,
                deliveryInstructions: true,
              },
            },
            payment: {
              select: {
                status: true,
                amount: true,
                method: true,
                paidAt: true,
              },
            },
          },
        });
      },
    );
  }

  async updateStatus(id: string, dto: UpdateOrderStatusDto) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    return this.prisma.order.update({
      where: { id },
      data: { status: dto.status },
    });
  }

  async cancel(userId: string, id: string) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order || order.userId !== userId) {
      throw new NotFoundException('Order not found');
    }
    if (!CANCELLABLE_STATUSES.includes(order.status)) {
      throw new BadRequestException('This order can no longer be cancelled');
    }
    return this.prisma.order.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }
}
