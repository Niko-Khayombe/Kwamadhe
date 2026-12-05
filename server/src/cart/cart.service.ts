import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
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

  private summarize(items: { quantity: number; food: { price: unknown } }[], deliveryFee: number) {
    const subtotal = items.reduce((sum, item) => sum + Number(item.food.price) * item.quantity, 0);
    const tax = Math.round(subtotal * TAX_RATE * 100) / 100;
    const total = Math.round((subtotal + tax + (items.length > 0 ? deliveryFee : 0)) * 100) / 100;
    return { subtotal, tax, deliveryFee: items.length > 0 ? deliveryFee : 0, total };
  }

  async getCart(userId: string) {
    const cart = await this.getOrCreateCart(userId);
    const items = await this.prisma.cartItem.findMany({
      where: { cartId: cart.id },
      include: { food: { include: { restaurant: true } } },
      orderBy: { createdAt: 'asc' },
    });

    const deliveryFee = items.length > 0 ? Number(items[0].food.restaurant.deliveryFee) : 0;
    const summary = this.summarize(items, deliveryFee);

    return { id: cart.id, items, ...summary };
  }

  async addItem(userId: string, dto: AddCartItemDto) {
    const food = await this.prisma.food.findUnique({ where: { id: dto.foodId } });
    if (!food) {
      throw new NotFoundException('Food not found');
    }
    if (!food.isAvailable) {
      throw new BadRequestException('This item is currently unavailable');
    }

    const cart = await this.getOrCreateCart(userId);

    const existingItems = await this.prisma.cartItem.findMany({
      where: { cartId: cart.id },
      include: { food: true },
      take: 1,
    });
    if (existingItems.length > 0 && existingItems[0].food.restaurantId !== food.restaurantId) {
      throw new ConflictException(
        'Your cart contains items from a different restaurant. Clear your cart to order from a new restaurant.',
      );
    }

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
    const item = await this.prisma.cartItem.findUnique({ where: { id: itemId }, include: { cart: true } });
    if (!item || item.cart.userId !== userId) {
      throw new NotFoundException('Cart item not found');
    }

    await this.prisma.cartItem.update({ where: { id: itemId }, data: { quantity: dto.quantity } });
    return this.getCart(userId);
  }

  async removeItem(userId: string, itemId: string) {
    const item = await this.prisma.cartItem.findUnique({ where: { id: itemId }, include: { cart: true } });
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
