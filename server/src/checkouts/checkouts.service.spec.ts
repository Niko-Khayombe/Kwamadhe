import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CheckoutsService } from './checkouts.service';
import { PrismaService } from '../prisma/prisma.service';

describe('CheckoutsService', () => {
  const restaurantA = {
    id: 'restaurant-a',
    name: 'Restaurant A',
    isOpen: true,
    deliveryFee: 50,
  };

  const restaurantB = {
    id: 'restaurant-b',
    name: 'Restaurant B',
    isOpen: true,
    deliveryFee: 80,
  };

  const cart = {
    id: 'cart-1',
    items: [
      {
        id: 'item-1',
        foodId: 'food-a',
        quantity: 2,
        food: {
          id: 'food-a',
          name: 'Meal A',
          price: 100,
          isAvailable: true,
          restaurant: restaurantA,
        },
      },
      {
        id: 'item-2',
        foodId: 'food-b',
        quantity: 1,
        food: {
          id: 'food-b',
          name: 'Meal B',
          price: 200,
          isAvailable: true,
          restaurant: restaurantB,
        },
      },
    ],
  };

  const address = { id: 'address-1', userId: 'user-1' };

  const checkoutResult = {
    id: 'checkout-1',
    userId: 'user-1',
    subtotal: 400,
    deliveryFee: 130,
    tax: 0,
    discount: 0,
    total: 530,
    orders: [],
    payment: {
      id: 'payment-1',
      checkoutId: 'checkout-1',
      amount: 530,
      method: 'MPESA',
      status: 'PENDING',
    },
    address,
  };

  const tx = {
    $queryRaw: jest.fn(),
    cart: { findUnique: jest.fn() },
    address: { findUnique: jest.fn() },
    checkout: {
      findUnique: jest.fn(),
      create: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    order: { create: jest.fn() },
    payment: { create: jest.fn() },
    cartItem: { deleteMany: jest.fn() },
    coupon: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  const prisma = {
    checkout: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  };

  let service: CheckoutsService;

  const dto = {
    addressId: 'address-1',
    paymentMethod: 'MPESA',
  };

  const idempotencyKey = 'checkout-request-123';

  beforeEach(() => {
    jest.resetAllMocks();

    prisma.checkout.findUnique.mockResolvedValue(null);
    prisma.$transaction.mockImplementation(
      async (callback: (transaction: typeof tx) => Promise<unknown>) =>
        callback(tx),
    );

    tx.$queryRaw.mockResolvedValue([{ id: 'cart-1' }]);
    tx.cart.findUnique.mockResolvedValue(cart);
    tx.address.findUnique.mockResolvedValue(address);
    tx.checkout.findUnique.mockResolvedValue(null);
    tx.checkout.create.mockResolvedValue({ id: 'checkout-1' });
    tx.checkout.findUniqueOrThrow.mockResolvedValue(checkoutResult);
    tx.order.create.mockResolvedValue({});
    tx.payment.create.mockResolvedValue({});
    tx.cartItem.deleteMany.mockResolvedValue({ count: 2 });

    service = new CheckoutsService(prisma as unknown as PrismaService);
  });

  describe('findOne', () => {
    it('returns a checkout belonging to the requesting customer', async () => {
      const expected = { ...checkoutResult, id: 'checkout-1' };
      const findFirst = jest.fn().mockResolvedValue(expected);
      (service as any).prisma.checkout.findFirst = findFirst;

      const result = await service.findOne('user-1', 'checkout-1');

      expect(result).toEqual(expected);
      expect(findFirst).toHaveBeenCalledWith({
        where: { id: 'checkout-1', userId: 'user-1' },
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
    });

    it('does not return a checkout belonging to another customer', async () => {
      const findFirst = jest.fn().mockResolvedValue(null);
      (service as any).prisma.checkout.findFirst = findFirst;

      await expect(service.findOne('user-2', 'checkout-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  it('creates separate restaurant orders and one combined payment', async () => {
    const result = await service.create('user-1', dto, idempotencyKey);

    expect(result).toEqual(checkoutResult);
    expect(tx.order.create).toHaveBeenCalledTimes(2);

    const orderCalls = tx.order.create.mock.calls.map(([args]) => args.data);

    expect(orderCalls).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          restaurantId: 'restaurant-a',
          subtotal: 200,
          deliveryFee: 50,
          total: 250,
          checkoutId: 'checkout-1',
        }),
        expect.objectContaining({
          restaurantId: 'restaurant-b',
          subtotal: 200,
          deliveryFee: 80,
          total: 280,
          checkoutId: 'checkout-1',
        }),
      ]),
    );

    expect(tx.payment.create).toHaveBeenCalledTimes(1);
    expect(tx.payment.create).toHaveBeenCalledWith({
      data: {
        checkoutId: 'checkout-1',
        amount: 530,
        method: 'MPESA',
        status: 'PENDING',
      },
    });

    expect(tx.checkout.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        idempotencyKey,
        userId: 'user-1',
        subtotal: 400,
        deliveryFee: 130,
        discount: 0,
        total: 530,
      }),
    });

    expect(tx.cartItem.deleteMany).toHaveBeenCalledWith({
      where: { cartId: 'cart-1' },
    });
  });

  it('rounds each M-Pesa restaurant order to whole KES without changing the combined total', async () => {
    const fractionalCart = {
      ...cart,
      items: [
        { ...cart.items[0], food: { ...cart.items[0].food, price: 100.25 } },
        { ...cart.items[1], food: { ...cart.items[1].food, price: 200.25 } },
      ],
    };
    tx.cart.findUnique.mockResolvedValue(fractionalCart);
    const expectedCheckout = {
      ...checkoutResult,
      subtotal: 400.5,
      total: 532,
      payment: { ...checkoutResult.payment, amount: 532 },
    };
    tx.checkout.findUniqueOrThrow.mockResolvedValue(expectedCheckout);

    const result = await service.create('user-1', dto, idempotencyKey);

    expect(result).toEqual(expectedCheckout);
    const orderData = tx.order.create.mock.calls.map(([args]) => args.data);
    expect(orderData.map((order) => order.total)).toEqual([251, 281]);
    expect(tx.payment.create).toHaveBeenCalledWith({
      data: {
        checkoutId: 'checkout-1',
        amount: 532,
        method: 'MPESA',
        status: 'PENDING',
      },
    });
  });

  it('rounds fractional M-Pesa order totals upward to a whole KES amount', async () => {
    const fractionalCart = {
      ...cart,
      items: [
        { ...cart.items[0], food: { ...cart.items[0].food, price: 100.01 } },
        { ...cart.items[1], food: { ...cart.items[1].food, price: 200.01 } },
      ],
    };
    tx.cart.findUnique.mockResolvedValue(fractionalCart);
    const expectedCheckout = {
      ...checkoutResult,
      subtotal: 400.02,
      total: 532,
      payment: { ...checkoutResult.payment, amount: 532 },
    };
    tx.checkout.findUniqueOrThrow.mockResolvedValue(expectedCheckout);

    const result = await service.create('user-1', dto, idempotencyKey);

    expect(result).toEqual(expectedCheckout);
    const orderData = tx.order.create.mock.calls.map(([args]) => args.data);
    expect(orderData.map((order) => order.total)).toEqual([251, 281]);
    expect(tx.payment.create).toHaveBeenCalledWith({
      data: {
        checkoutId: 'checkout-1',
        amount: 532,
        method: 'MPESA',
        status: 'PENDING',
      },
    });
  });

  it('returns an existing checkout for the same idempotency key', async () => {
    prisma.checkout.findUnique.mockResolvedValue(checkoutResult);

    const result = await service.create('user-1', dto, idempotencyKey);

    expect(result).toEqual(checkoutResult);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rechecks idempotency inside the transaction before reading the cart', async () => {
    tx.checkout.findUnique.mockResolvedValue(checkoutResult);

    const result = await service.create('user-1', dto, idempotencyKey);

    expect(result).toEqual(checkoutResult);
    expect(tx.cart.findUnique).not.toHaveBeenCalled();
    expect(tx.checkout.create).not.toHaveBeenCalled();
    expect(tx.order.create).not.toHaveBeenCalled();
    expect(tx.payment.create).not.toHaveBeenCalled();
  });

  it('rejects an idempotency key belonging to another customer', async () => {
    prisma.checkout.findUnique.mockResolvedValue({
      ...checkoutResult,
      userId: 'another-user',
    });

    await expect(service.create('user-1', dto, idempotencyKey)).rejects.toThrow(
      ConflictException,
    );

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('retries serialization conflicts and completes the checkout', async () => {
    const conflict = new Prisma.PrismaClientKnownRequestError(
      'Transaction failed due to a write conflict or deadlock',
      { code: 'P2034', clientVersion: '6.19.3' },
    );

    prisma.$transaction
      .mockRejectedValueOnce(conflict)
      .mockImplementationOnce(
        async (callback: (transaction: typeof tx) => Promise<unknown>) =>
          callback(tx),
      );

    const result = await service.create('user-1', dto, idempotencyKey);

    expect(result).toEqual(checkoutResult);
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });

  it('stops retrying after three failed transaction attempts', async () => {
    const conflict = new Prisma.PrismaClientKnownRequestError(
      'Transaction failed due to a write conflict or deadlock',
      { code: 'P2034', clientVersion: '6.19.3' },
    );

    prisma.$transaction.mockRejectedValue(conflict);

    await expect(service.create('user-1', dto, idempotencyKey)).rejects.toThrow(
      'Transaction failed due to a write conflict or deadlock',
    );

    expect(prisma.$transaction).toHaveBeenCalledTimes(3);
  });

  it('rejects an empty cart', async () => {
    tx.cart.findUnique.mockResolvedValue({
      id: 'cart-1',
      items: [],
    });

    await expect(service.create('user-1', dto, idempotencyKey)).rejects.toThrow(
      BadRequestException,
    );

    expect(tx.checkout.create).not.toHaveBeenCalled();
    expect(tx.order.create).not.toHaveBeenCalled();
    expect(tx.payment.create).not.toHaveBeenCalled();
  });

  it('rejects an address that does not belong to the customer', async () => {
    tx.address.findUnique.mockResolvedValue({
      id: 'address-1',
      userId: 'another-user',
    });

    await expect(service.create('user-1', dto, idempotencyKey)).rejects.toThrow(
      NotFoundException,
    );

    expect(tx.checkout.create).not.toHaveBeenCalled();
  });

  it('rejects unavailable food before creating checkout records', async () => {
    tx.cart.findUnique.mockResolvedValue({
      ...cart,
      items: [
        {
          ...cart.items[0],
          food: {
            ...cart.items[0].food,
            isAvailable: false,
          },
        },
      ],
    });

    await expect(service.create('user-1', dto, idempotencyKey)).rejects.toThrow(
      BadRequestException,
    );

    expect(tx.checkout.create).not.toHaveBeenCalled();
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('rejects a closed restaurant before creating checkout records', async () => {
    tx.cart.findUnique.mockResolvedValue({
      ...cart,
      items: [
        {
          ...cart.items[0],
          food: {
            ...cart.items[0].food,
            restaurant: { ...restaurantA, isOpen: false },
          },
        },
      ],
    });

    await expect(service.create('user-1', dto, idempotencyKey)).rejects.toThrow(
      BadRequestException,
    );

    expect(tx.checkout.create).not.toHaveBeenCalled();
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('applies a coupon once and distributes its discount across orders', async () => {
    tx.coupon.findUnique.mockResolvedValue({
      id: 'coupon-1',
      code: 'SAVE10',
      isActive: true,
      expiresAt: null,
      usageLimit: 10,
      timesUsed: 0,
      minimumOrder: null,
      discountType: 'PERCENTAGE',
      discountValue: 10,
      maximumDiscount: null,
    });

    await service.create(
      'user-1',
      { ...dto, couponCode: 'save10' },
      idempotencyKey,
    );

    expect(tx.coupon.update).toHaveBeenCalledTimes(1);
    expect(tx.coupon.update).toHaveBeenCalledWith({
      where: { id: 'coupon-1' },
      data: { timesUsed: { increment: 1 } },
    });

    const orderCalls = tx.order.create.mock.calls.map(([args]) => args.data);

    expect(orderCalls).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          restaurantId: 'restaurant-a',
          discount: 20,
          total: 230,
        }),
        expect.objectContaining({
          restaurantId: 'restaurant-b',
          discount: 20,
          total: 260,
        }),
      ]),
    );

    expect(tx.payment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        amount: 490,
        checkoutId: 'checkout-1',
      }),
    });
  });

  it('rejects a coupon that has reached its usage limit', async () => {
    tx.coupon.findUnique.mockResolvedValue({
      id: 'coupon-1',
      code: 'SAVE10',
      isActive: true,
      expiresAt: null,
      usageLimit: 1,
      timesUsed: 1,
      minimumOrder: null,
      discountType: 'PERCENTAGE',
      discountValue: 10,
      maximumDiscount: null,
    });

    await expect(
      service.create(
        'user-1',
        { ...dto, couponCode: 'SAVE10' },
        idempotencyKey,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(tx.checkout.create).not.toHaveBeenCalled();
    expect(tx.order.create).not.toHaveBeenCalled();
    expect(tx.payment.create).not.toHaveBeenCalled();
  });
});
