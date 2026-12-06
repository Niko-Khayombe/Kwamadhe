import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CartService } from './cart.service';
import { PrismaService } from '../prisma/prisma.service';

describe('CartService', () => {
  const prisma = {
    cart: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    cartItem: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    food: {
      findUnique: jest.fn(),
    },
  };

  let service: CartService;

  const restaurantA = {
    id: 'restaurant-a',
    name: 'Restaurant A',
    deliveryFee: 50,
  };
  const restaurantB = {
    id: 'restaurant-b',
    name: 'Restaurant B',
    deliveryFee: 80,
  };

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.cart.findUnique.mockResolvedValue({ id: 'cart-1' });
    prisma.cartItem.findMany.mockResolvedValue([]);
    service = new CartService(prisma as unknown as PrismaService);
  });

  it('groups cart items by restaurant and calculates combined totals', async () => {
    prisma.cartItem.findMany.mockResolvedValue([
      {
        id: 'item-1',
        quantity: 2,
        food: { id: 'food-1', price: 100, restaurant: restaurantA },
      },
      {
        id: 'item-2',
        quantity: 1,
        food: { id: 'food-2', price: 200, restaurant: restaurantB },
      },
      {
        id: 'item-3',
        quantity: 1,
        food: { id: 'food-3', price: 50, restaurant: restaurantA },
      },
    ]);

    const result = await service.getCart('user-1');

    expect(result.items).toHaveLength(3);
    expect(result.restaurants).toHaveLength(2);
    expect(result.restaurants[0]).toMatchObject({
      restaurant: restaurantA,
      subtotal: 250,
      deliveryFee: 50,
      total: 300,
    });
    expect(result.restaurants[1]).toMatchObject({
      restaurant: restaurantB,
      subtotal: 200,
      deliveryFee: 80,
      total: 280,
    });
    expect(result).toMatchObject({
      subtotal: 450,
      tax: 0,
      deliveryFee: 130,
      total: 580,
    });
  });

  it('returns zero totals and no restaurant groups for an empty cart', async () => {
    const result = await service.getCart('user-1');

    expect(result).toMatchObject({
      items: [],
      restaurants: [],
      subtotal: 0,
      tax: 0,
      deliveryFee: 0,
      total: 0,
    });
  });

  it('allows adding food from a different restaurant to the same cart', async () => {
    prisma.food.findUnique.mockResolvedValue({
      id: 'food-b',
      isAvailable: true,
      restaurantId: restaurantB.id,
    });
    prisma.cartItem.findUnique.mockResolvedValue(null);

    await service.addItem('user-1', { foodId: 'food-b', quantity: 1 });

    expect(prisma.cartItem.create).toHaveBeenCalledWith({
      data: { cartId: 'cart-1', foodId: 'food-b', quantity: 1 },
    });
  });

  it('increments quantity when the same food is added again', async () => {
    prisma.food.findUnique.mockResolvedValue({
      id: 'food-a',
      isAvailable: true,
      restaurantId: restaurantA.id,
    });
    prisma.cartItem.findUnique.mockResolvedValue({
      id: 'item-1',
      quantity: 2,
    });

    await service.addItem('user-1', { foodId: 'food-a', quantity: 3 });

    expect(prisma.cartItem.update).toHaveBeenCalledWith({
      where: { id: 'item-1' },
      data: { quantity: 5 },
    });
  });

  it('rejects adding a food that does not exist', async () => {
    prisma.food.findUnique.mockResolvedValue(null);

    await expect(
      service.addItem('user-1', { foodId: 'missing', quantity: 1 }),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects adding unavailable food', async () => {
    prisma.food.findUnique.mockResolvedValue({
      id: 'food-a',
      isAvailable: false,
    });

    await expect(
      service.addItem('user-1', { foodId: 'food-a', quantity: 1 }),
    ).rejects.toThrow(BadRequestException);
  });
});
