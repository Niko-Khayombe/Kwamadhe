import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus, RestaurantPermission, UserRole } from '@prisma/client';
import { OrdersService } from './orders.service';
import { PrismaService } from '../prisma/prisma.service';
import { CouponsService } from '../coupons/coupons.service';
import { RestaurantMembershipsService } from '../restaurant-memberships/restaurant-memberships.service';
import type { AuthenticatedUser } from '../auth/jwt.strategy';

describe('OrdersService restaurant order management', () => {
  const user: AuthenticatedUser = {
    id: 'staff-1',
    email: 'staff@example.com',
    role: UserRole.CUSTOMER,
  };

  const prisma = {};
  const coupons = {};

  const tx = {
    order: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  const memberships = {
    withPermission: jest.fn(),
  };

  let service: OrdersService;

  beforeEach(() => {
    jest.resetAllMocks();

    tx.order.updateMany.mockResolvedValue({ count: 1 });

    memberships.withPermission.mockImplementation(
      (_user, _restaurantId, _permission, operation) => operation(tx),
    );

    service = new OrdersService(
      prisma as unknown as PrismaService,
      coupons as unknown as CouponsService,
      memberships as unknown as RestaurantMembershipsService,
    );
  });

  describe('findAllForRestaurant', () => {
    it('lists only orders belonging to the requested restaurant', async () => {
      const orders = [{ id: 'order-1', restaurantId: 'restaurant-1' }];
      tx.order.findMany.mockResolvedValue(orders);

      await expect(
        service.findAllForRestaurant(user, 'restaurant-1'),
      ).resolves.toEqual(orders);

      expect(memberships.withPermission).toHaveBeenCalledWith(
        user,
        'restaurant-1',
        RestaurantPermission.MANAGE_ORDERS,
        expect.any(Function),
      );

      expect(tx.order.findMany).toHaveBeenCalledWith({
        where: { restaurantId: 'restaurant-1' },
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
      });
    });

    it('does not list orders when MANAGE_ORDERS permission is denied', async () => {
      memberships.withPermission.mockRejectedValue(new ForbiddenException());

      await expect(
        service.findAllForRestaurant(user, 'restaurant-1'),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.order.findMany).not.toHaveBeenCalled();
    });
  });

  describe('updateRestaurantOrderStatus', () => {
    it('allows PENDING orders to be confirmed', async () => {
      const updated = { id: 'order-1', status: OrderStatus.CONFIRMED };

      tx.order.findFirst
        .mockResolvedValueOnce({
          id: 'order-1',
          status: OrderStatus.PENDING,
        })
        .mockResolvedValueOnce(updated);

      await expect(
        service.updateRestaurantOrderStatus(user, 'restaurant-1', 'order-1', {
          status: OrderStatus.CONFIRMED,
        }),
      ).resolves.toEqual(updated);

      expect(memberships.withPermission).toHaveBeenCalledWith(
        user,
        'restaurant-1',
        RestaurantPermission.MANAGE_ORDERS,
        expect.any(Function),
      );

      expect(tx.order.findFirst).toHaveBeenCalledWith({
        where: { id: 'order-1', restaurantId: 'restaurant-1' },
        select: { id: true, status: true },
      });

      expect(tx.order.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'order-1',
          restaurantId: 'restaurant-1',
          status: OrderStatus.PENDING,
        },
        data: { status: OrderStatus.CONFIRMED },
      });

      expect(tx.order.findFirst).toHaveBeenLastCalledWith({
        where: { id: 'order-1', restaurantId: 'restaurant-1' },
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
    });

    it('allows CONFIRMED orders to move to PREPARING', async () => {
      tx.order.findFirst
        .mockResolvedValueOnce({
          id: 'order-1',
          status: OrderStatus.CONFIRMED,
        })
        .mockResolvedValueOnce({
          id: 'order-1',
          status: OrderStatus.PREPARING,
        });

      await expect(
        service.updateRestaurantOrderStatus(user, 'restaurant-1', 'order-1', {
          status: OrderStatus.PREPARING,
        }),
      ).resolves.toMatchObject({ status: OrderStatus.PREPARING });
    });

    it('allows PREPARING orders to move to READY', async () => {
      tx.order.findFirst
        .mockResolvedValueOnce({
          id: 'order-1',
          status: OrderStatus.PREPARING,
        })
        .mockResolvedValueOnce({
          id: 'order-1',
          status: OrderStatus.READY,
        });

      await expect(
        service.updateRestaurantOrderStatus(user, 'restaurant-1', 'order-1', {
          status: OrderStatus.READY,
        }),
      ).resolves.toMatchObject({ status: OrderStatus.READY });
    });

    it('allows PENDING orders to be cancelled', async () => {
      tx.order.findFirst
        .mockResolvedValueOnce({
          id: 'order-1',
          status: OrderStatus.PENDING,
        })
        .mockResolvedValueOnce({
          id: 'order-1',
          status: OrderStatus.CANCELLED,
        });

      await expect(
        service.updateRestaurantOrderStatus(user, 'restaurant-1', 'order-1', {
          status: OrderStatus.CANCELLED,
        }),
      ).resolves.toMatchObject({ status: OrderStatus.CANCELLED });
    });

    it('rejects transitions that are not allowed', async () => {
      tx.order.findFirst.mockResolvedValue({
        id: 'order-1',
        status: OrderStatus.PENDING,
      });

      await expect(
        service.updateRestaurantOrderStatus(user, 'restaurant-1', 'order-1', {
          status: OrderStatus.READY,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(tx.order.updateMany).not.toHaveBeenCalled();
    });

    it('rejects a concurrent status change instead of overwriting it', async () => {
      tx.order.findFirst.mockResolvedValueOnce({
        id: 'order-1',
        status: OrderStatus.PENDING,
      });
      tx.order.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(
        service.updateRestaurantOrderStatus(user, 'restaurant-1', 'order-1', {
          status: OrderStatus.CONFIRMED,
        }),
      ).rejects.toThrow(ConflictException);

      expect(tx.order.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'order-1',
          restaurantId: 'restaurant-1',
          status: OrderStatus.PENDING,
        },
        data: { status: OrderStatus.CONFIRMED },
      });

      expect(tx.order.findFirst).toHaveBeenCalledTimes(1);
    });

    it('rejects updates to orders belonging to another restaurant', async () => {
      tx.order.findFirst.mockResolvedValue(null);

      await expect(
        service.updateRestaurantOrderStatus(
          user,
          'restaurant-1',
          'order-from-another-restaurant',
          { status: OrderStatus.CONFIRMED },
        ),
      ).rejects.toThrow(NotFoundException);

      expect(tx.order.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'order-from-another-restaurant',
          restaurantId: 'restaurant-1',
        },
        select: { id: true, status: true },
      });

      expect(tx.order.updateMany).not.toHaveBeenCalled();
    });

    it('does not update an order when MANAGE_ORDERS permission is denied', async () => {
      memberships.withPermission.mockRejectedValue(new ForbiddenException());

      await expect(
        service.updateRestaurantOrderStatus(user, 'restaurant-1', 'order-1', {
          status: OrderStatus.CONFIRMED,
        }),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.order.findFirst).not.toHaveBeenCalled();
      expect(tx.order.updateMany).not.toHaveBeenCalled();
    });

    it('rejects changes to terminal order statuses', async () => {
      tx.order.findFirst.mockResolvedValue({
        id: 'order-1',
        status: OrderStatus.DELIVERED,
      });

      await expect(
        service.updateRestaurantOrderStatus(user, 'restaurant-1', 'order-1', {
          status: OrderStatus.CANCELLED,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(tx.order.updateMany).not.toHaveBeenCalled();
    });
  });
});
