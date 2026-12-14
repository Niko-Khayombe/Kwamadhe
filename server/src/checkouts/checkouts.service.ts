import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, DiscountType } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { TAX_RATE } from '../common/pricing.constants';

@Injectable()
export class CheckoutsService {
  constructor(private readonly prisma: PrismaService) {}

  private toCents(value: unknown): number {
    return Math.round(Number(value) * 100);
  }

  private fromCents(value: number): number {
    return value / 100;
  }

  private generateOrderNumber(): string {
    return `FO-${randomUUID().slice(0, 8).toUpperCase()}`;
  }

  private async findExistingCheckout(userId: string, idempotencyKey: string) {
    const checkout = await this.prisma.checkout.findUnique({
      where: { idempotencyKey },
      include: {
        orders: {
          include: {
            items: { include: { food: true } },
            restaurant: true,
            address: true,
          },
        },
        payment: true,
        address: true,
      },
    });

    if (checkout && checkout.userId !== userId) {
      throw new ConflictException(
        'This idempotency key belongs to another customer',
      );
    }

    return checkout;
  }

  async findOne(userId: string, checkoutId: string) {
    const checkout = await this.prisma.checkout.findFirst({
      where: { id: checkoutId, userId },
      include: {
        orders: {
          include: {
            items: { include: { food: true } },
            restaurant: true,
            address: true,
          },
        },
        payment: true,
        address: true,
      },
    });

    if (!checkout) {
      throw new NotFoundException('Checkout not found');
    }

    return checkout;
  }

  async create(userId: string, dto: CreateCheckoutDto, idempotencyKey: string) {
    const existing = await this.findExistingCheckout(userId, idempotencyKey);
    if (existing) return existing;

    try {
      let transactionAttempt = 0;

      while (true) {
        try {
          return await this.prisma.$transaction(
            async (tx) => {
              // Serialize checkouts for the same cart.
              const carts = await tx.$queryRaw<Array<{ id: string }>>`
            SELECT "id"
            FROM "Cart"
            WHERE "userId" = ${userId}
            FOR UPDATE
          `;

              // Recheck after acquiring the cart lock. A concurrent request
              // using this key may already have completed and cleared the cart.
              const existingInTransaction = await tx.checkout.findUnique({
                where: { idempotencyKey },
                include: {
                  orders: {
                    include: {
                      items: { include: { food: true } },
                      restaurant: true,
                      address: true,
                    },
                  },
                  payment: true,
                  address: true,
                },
              });

              if (existingInTransaction) {
                if (existingInTransaction.userId !== userId) {
                  throw new ConflictException(
                    'This idempotency key belongs to another customer',
                  );
                }

                return existingInTransaction;
              }

              if (carts.length === 0) {
                throw new BadRequestException('Your cart is empty');
              }

              const cart = await tx.cart.findUnique({
                where: { userId },
                include: {
                  items: {
                    include: {
                      food: {
                        include: { restaurant: true },
                      },
                    },
                    orderBy: { createdAt: 'asc' },
                  },
                },
              });

              if (!cart || cart.items.length === 0) {
                throw new BadRequestException('Your cart is empty');
              }

              const address = await tx.address.findUnique({
                where: { id: dto.addressId },
              });

              if (!address || address.userId !== userId) {
                throw new NotFoundException('Delivery address not found');
              }

              // Validate every item and restaurant before creating any records.
              for (const item of cart.items) {
                if (!item.food.isAvailable) {
                  throw new BadRequestException(
                    `"${item.food.name}" is no longer available. Please update your cart.`,
                  );
                }

                if (!item.food.restaurant.isOpen) {
                  throw new BadRequestException(
                    `${item.food.restaurant.name} is currently closed.`,
                  );
                }
              }

              type CartItem = (typeof cart.items)[number];
              type RestaurantGroup = {
                restaurant: CartItem['food']['restaurant'];
                items: CartItem[];
                subtotalCents: number;
                taxCents: number;
                deliveryFeeCents: number;
                discountCents: number;
              };

              const groups = new Map<string, RestaurantGroup>();

              for (const item of cart.items) {
                const restaurant = item.food.restaurant;
                let group = groups.get(restaurant.id);

                if (!group) {
                  group = {
                    restaurant,
                    items: [],
                    subtotalCents: 0,
                    taxCents: 0,
                    deliveryFeeCents: 0,
                    discountCents: 0,
                  };
                  groups.set(restaurant.id, group);
                }

                group.items.push(item);
                group.subtotalCents +=
                  this.toCents(item.food.price) * item.quantity;
              }

              const restaurantGroups = Array.from(groups.values()).sort(
                (a, b) => a.restaurant.id.localeCompare(b.restaurant.id),
              );

              let subtotalCents = 0;
              let taxCents = 0;
              let deliveryFeeCents = 0;

              for (const group of restaurantGroups) {
                group.taxCents = Math.round(group.subtotalCents * TAX_RATE);
                group.deliveryFeeCents = this.toCents(
                  group.restaurant.deliveryFee,
                );

                subtotalCents += group.subtotalCents;
                taxCents += group.taxCents;
                deliveryFeeCents += group.deliveryFeeCents;
              }

              // Lock and revalidate the coupon inside this transaction.
              let couponId: string | undefined;
              let couponCode: string | undefined;
              let discountCents = 0;

              if (dto.couponCode) {
                const normalizedCode = dto.couponCode.trim().toUpperCase();

                await tx.$queryRaw<Array<{ id: string }>>`
              SELECT "id"
              FROM "Coupon"
              WHERE "code" = ${normalizedCode}
              FOR UPDATE
            `;

                const coupon = await tx.coupon.findUnique({
                  where: { code: normalizedCode },
                });

                if (!coupon || !coupon.isActive) {
                  throw new NotFoundException('Coupon not found or inactive');
                }

                if (coupon.expiresAt && coupon.expiresAt < new Date()) {
                  throw new BadRequestException('This coupon has expired');
                }

                if (
                  coupon.usageLimit !== null &&
                  coupon.timesUsed >= coupon.usageLimit
                ) {
                  throw new BadRequestException(
                    'This coupon has reached its usage limit',
                  );
                }

                const minimumOrderCents = coupon.minimumOrder
                  ? this.toCents(coupon.minimumOrder)
                  : 0;

                if (subtotalCents < minimumOrderCents) {
                  throw new BadRequestException(
                    `This coupon requires a minimum order of KES ${this.fromCents(minimumOrderCents)}`,
                  );
                }

                if (coupon.discountType === DiscountType.PERCENTAGE) {
                  discountCents = Math.round(
                    (subtotalCents * Number(coupon.discountValue)) / 100,
                  );
                } else {
                  discountCents = this.toCents(coupon.discountValue);
                }

                if (coupon.maximumDiscount !== null) {
                  discountCents = Math.min(
                    discountCents,
                    this.toCents(coupon.maximumDiscount),
                  );
                }

                discountCents = Math.min(discountCents, subtotalCents);
                couponId = coupon.id;
                couponCode = coupon.code;

                // Distribute discount proportionally; the final group receives
                // the remaining cents so the restaurant discounts sum exactly.
                let allocatedCents = 0;

                restaurantGroups.forEach((group, index) => {
                  const isLast = index === restaurantGroups.length - 1;
                  const share = isLast
                    ? discountCents - allocatedCents
                    : Math.floor(
                        (discountCents * group.subtotalCents) / subtotalCents,
                      );

                  group.discountCents = share;
                  allocatedCents += share;
                });

                await tx.coupon.update({
                  where: { id: coupon.id },
                  data: { timesUsed: { increment: 1 } },
                });
              }

              // Daraja STK Push accepts whole KES amounts. Round each restaurant
              // order independently and include the sub-shilling adjustment in
              // its tax total so checkout, order, and payment totals stay equal.
              if (dto.paymentMethod === 'MPESA') {
                for (const group of restaurantGroups) {
                  const groupTotalBeforeRounding =
                    group.subtotalCents -
                    group.discountCents +
                    group.taxCents +
                    group.deliveryFeeCents;
                  const roundedGroupTotal =
                    Math.round(groupTotalBeforeRounding / 100) * 100;
                  group.taxCents +=
                    roundedGroupTotal - groupTotalBeforeRounding;
                }
                taxCents = restaurantGroups.reduce(
                  (total, group) => total + group.taxCents,
                  0,
                );
              }

              const totalCents =
                subtotalCents - discountCents + taxCents + deliveryFeeCents;

              const checkout = await tx.checkout.create({
                data: {
                  idempotencyKey,
                  userId,
                  addressId: address.id,
                  couponId,
                  couponCode,
                  subtotal: this.fromCents(subtotalCents),
                  deliveryFee: this.fromCents(deliveryFeeCents),
                  tax: this.fromCents(taxCents),
                  discount: this.fromCents(discountCents),
                  total: this.fromCents(totalCents),
                },
              });

              for (const group of restaurantGroups) {
                const groupTotalCents =
                  group.subtotalCents -
                  group.discountCents +
                  group.taxCents +
                  group.deliveryFeeCents;

                await tx.order.create({
                  data: {
                    orderNumber: this.generateOrderNumber(),
                    userId,
                    restaurantId: group.restaurant.id,
                    addressId: address.id,
                    couponId,
                    checkoutId: checkout.id,
                    subtotal: this.fromCents(group.subtotalCents),
                    deliveryFee: this.fromCents(group.deliveryFeeCents),
                    tax: this.fromCents(group.taxCents),
                    discount: this.fromCents(group.discountCents),
                    total: this.fromCents(groupTotalCents),
                    items: {
                      create: group.items.map((item) => ({
                        foodId: item.foodId,
                        quantity: item.quantity,
                        price: item.food.price,
                      })),
                    },
                  },
                });
              }

              await tx.payment.create({
                data: {
                  checkoutId: checkout.id,
                  amount: this.fromCents(totalCents),
                  method: dto.paymentMethod,
                  status: 'PENDING',
                },
              });

              await tx.cartItem.deleteMany({
                where: { cartId: cart.id },
              });

              return tx.checkout.findUniqueOrThrow({
                where: { id: checkout.id },
                include: {
                  orders: {
                    include: {
                      items: { include: { food: true } },
                      restaurant: true,
                      address: true,
                    },
                  },
                  payment: true,
                  address: true,
                },
              });
            },
            {
              isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
            },
          );
        } catch (transactionError) {
          const isSerializationConflict =
            transactionError instanceof Prisma.PrismaClientKnownRequestError &&
            transactionError.code === 'P2034';

          if (isSerializationConflict && transactionAttempt < 2) {
            transactionAttempt += 1;
            continue;
          }

          throw transactionError;
        }
      }
    } catch (error) {
      // Another request may have completed this same checkout concurrently.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const duplicate = await this.findExistingCheckout(
          userId,
          idempotencyKey,
        );
        if (duplicate) return duplicate;
      }

      throw error;
    }
  }
}
