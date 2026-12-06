import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AddCartItemDto, UpdateCartItemDto } from './dto/cart.dto';
import { TAX_RATE } from '../common/pricing.constants';

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  private async getOrCreateCart(userId: string) {
    let cart = await this.prisma.cart.findUnique({ where: { userId } });
    if (!cart) {
      cart = await this.prisma.cart.create({ data: { userId } });
    }
    return cart;
  }

  private money(value: number): number {
    return Math.round(value * 100) / 100;
  }

  private summarize(
    items: { quantity: number; food: { price: unknown } }[],
    deliveryFee: number,
  ) {
    const subtotal = this.money(
      items.reduce(
        (sum, item) => sum + Number(item.food.price) * item.quantity,
        0,
      ),
    );
    const tax = this.money(subtotal * TAX_RATE);
    const fee = items.length > 0 ? deliveryFee : 0;
    const total = this.money(subtotal + tax + fee);

    return { subtotal, tax, deliveryFee: fee, total };
  }

  async getCart(userId: string) {
    const cart = await this.getOrCreateCart(userId);
    const items = await this.prisma.cartItem.findMany({
      where: { cartId: cart.id },
      include: { food: { include: { restaurant: true } } },
      orderBy: { createdAt: 'asc' },
    });

    const grouped = new Map<string, {
      restaurant: (typeof items)[number]['food']['restaurant'];
      items: typeof items;
    }>();

    for (const item of items) {
      const restaurant = item.food.restaurant;
      let group = grouped.get(restaurant.id);

      if (!group) {
        group = { restaurant, items: [] };
        grouped.set(restaurant.id, group);
      }

      group.items.push(item);
    }

    const restaurants = Array.from(grouped.values()).map((group) => ({
      restaurant: group.restaurant,
      items: group.items,
      ...this.summarize(
        group.items,
        Number(group.restaurant.deliveryFee),
      ),
    }));

    const subtotal = this.money(
      restaurants.reduce((sum, group) => sum + group.subtotal, 0),
    );
    const tax = this.money(
      restaurants.reduce((sum, group) => sum + group.tax, 0),
    );
    const deliveryFee = this.money(
      restaurants.reduce((sum, group) => sum + group.deliveryFee, 0),
    );
    const total = this.money(subtotal + tax + deliveryFee);

    return {
      id: cart.id,
      items,
      restaurants,
      subtotal,
      tax,
      deliveryFee,
      total,
    };
  }

  async addItem(userId: string, dto: AddCartItemDto) {
    const food = await this.prisma.food.findUnique({
      where: { id: dto.foodId },
    });
    if (!food) {
      throw new NotFoundException('Food not found');
    }
    if (!food.isAvailable) {
      throw new BadRequestException('This item is currently unavailable');
    }

    const cart = await this.getOrCreateCart(userId);
    const existingItem = await this.prisma.cartItem.findUnique({
      where: { cartId_foodId: { cartId: cart.id, foodId: dto.foodId } },
    });

    if (existingItem) {
      await this.prisma.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: existingItem.quantity + dto.quantity },
      });
    } else {
      await this.prisma.cartItem.create({
        data: { cartId: cart.id, foodId: dto.foodId, quantity: dto.quantity },
      });
    }

    return this.getCart(userId);
  }

  async updateItem(userId: string, itemId: string, dto: UpdateCartItemDto) {
    const item = await this.prisma.cartItem.findUnique({
      where: { id: itemId },
      include: { cart: true },
    });
    if (!item || item.cart.userId !== userId) {
      throw new NotFoundException('Cart item not found');
    }

    await this.prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity: dto.quantity },
    });
    return this.getCart(userId);
  }

  async removeItem(userId: string, itemId: string) {
    const item = await this.prisma.cartItem.findUnique({
      where: { id: itemId },
      include: { cart: true },
    });
    if (!item || item.cart.userId !== userId) {
      throw new NotFoundException('Cart item not found');
    }

    await this.prisma.cartItem.delete({ where: { id: itemId } });
    return this.getCart(userId);
  }

  async clearCart(userId: string) {
    const cart = await this.getOrCreateCart(userId);
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    return this.getCart(userId);
  }
}
