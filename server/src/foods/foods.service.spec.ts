import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { RestaurantPermission, UserRole } from '@prisma/client';
import { FoodsService } from './foods.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { RestaurantMembershipsService } from '../restaurant-memberships/restaurant-memberships.service';
import type { AuthenticatedUser } from '../auth/jwt.strategy';
import type { CreateFoodDto, UpdateFoodDto } from './dto/food.dto';

describe('FoodsService authorization', () => {
  const user: AuthenticatedUser = {
    id: 'user-1',
    email: 'owner@example.com',
    role: UserRole.CUSTOMER,
  };

  const prisma = {
    food: {
      findUnique: jest.fn(),
    },
  };

  const tx = {
    food: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  const redis = {
    getCache: jest.fn(),
    setCache: jest.fn(),
    delCache: jest.fn(),
  };

  const memberships = {
    withPermission: jest.fn(),
  };

  let service: FoodsService;

  beforeEach(() => {
    jest.resetAllMocks();
    memberships.withPermission.mockImplementation(
      (_user, _restaurantId, _permission, operation) => operation(tx),
    );
    service = new FoodsService(
      prisma as unknown as PrismaService,
      redis as unknown as RedisService,
      memberships as unknown as RestaurantMembershipsService,
    );
  });

  const createDto: CreateFoodDto = {
    name: 'Pilau',
    description: 'Spiced rice',
    price: 250,
    categoryId: 'category-1',
    restaurantId: 'restaurant-1',
    preparationTime: 20,
  };

  it('requires MANAGE_MENU before creating food', async () => {
    const created = { id: 'food-1', ...createDto };
    tx.food.create.mockResolvedValue(created);

    await expect(service.create(createDto, user)).resolves.toEqual(created);

    expect(memberships.withPermission).toHaveBeenCalledWith(
      user,
      'restaurant-1',
      RestaurantPermission.MANAGE_MENU,
      expect.any(Function),
    );
    expect(tx.food.create).toHaveBeenCalledWith({
      data: createDto,
    });
    expect(redis.delCache).toHaveBeenCalledWith('restaurant:restaurant-1');
  });

  it('does not create food when menu permission is denied', async () => {
    memberships.withPermission.mockRejectedValue(new ForbiddenException());

    await expect(service.create(createDto, user)).rejects.toThrow(
      ForbiddenException,
    );

    expect(tx.food.create).not.toHaveBeenCalled();
    expect(redis.delCache).not.toHaveBeenCalled();
  });

  it('authorizes updates using the food actual restaurant ID', async () => {
    const food = {
      id: 'food-1',
      restaurantId: 'actual-restaurant',
    };
    const dto: UpdateFoodDto = { name: 'Updated Pilau' };
    const updated = { ...food, ...dto };

    prisma.food.findUnique.mockResolvedValue(food);
    tx.food.findUnique.mockResolvedValue(food);
    tx.food.update.mockResolvedValue(updated);

    await expect(service.update('food-1', dto, user)).resolves.toEqual(updated);

    expect(prisma.food.findUnique).toHaveBeenCalledWith({
      where: { id: 'food-1' },
      select: { id: true, restaurantId: true },
    });
    expect(memberships.withPermission).toHaveBeenCalledWith(
      user,
      'actual-restaurant',
      RestaurantPermission.MANAGE_MENU,
      expect.any(Function),
    );
    expect(tx.food.update).toHaveBeenCalledWith({
      where: { id: 'food-1' },
      data: dto,
    });
    expect(redis.delCache).toHaveBeenCalledWith('restaurant:actual-restaurant');
  });

  it('does not update food if it disappears before the transaction re-check', async () => {
    prisma.food.findUnique.mockResolvedValue({
      id: 'food-1',
      restaurantId: 'restaurant-1',
    });
    tx.food.findUnique.mockResolvedValue(null);

    await expect(
      service.update('food-1', { name: 'Updated' }, user),
    ).rejects.toThrow(NotFoundException);

    expect(tx.food.update).not.toHaveBeenCalled();
    expect(redis.delCache).not.toHaveBeenCalled();
  });

  it('does not delete food if its restaurant association changes before the transaction re-check', async () => {
    prisma.food.findUnique.mockResolvedValue({
      id: 'food-1',
      restaurantId: 'restaurant-1',
    });
    tx.food.findUnique.mockResolvedValue({
      id: 'food-1',
      restaurantId: 'another-restaurant',
    });

    await expect(service.remove('food-1', user)).rejects.toThrow(
      NotFoundException,
    );

    expect(tx.food.delete).not.toHaveBeenCalled();
    expect(redis.delCache).not.toHaveBeenCalled();
  });

  it('does not update food when menu permission is denied', async () => {
    prisma.food.findUnique.mockResolvedValue({
      id: 'food-1',
      restaurantId: 'actual-restaurant',
    });
    memberships.withPermission.mockRejectedValue(new ForbiddenException());

    await expect(
      service.update('food-1', { name: 'Unauthorized' }, user),
    ).rejects.toThrow(ForbiddenException);

    expect(tx.food.update).not.toHaveBeenCalled();
    expect(redis.delCache).not.toHaveBeenCalled();
  });

  it('returns not found when updating a nonexistent food item', async () => {
    prisma.food.findUnique.mockResolvedValue(null);

    await expect(
      service.update('missing-food', { name: 'Updated' }, user),
    ).rejects.toThrow(NotFoundException);

    expect(memberships.withPermission).not.toHaveBeenCalled();
    expect(tx.food.update).not.toHaveBeenCalled();
  });

  it('authorizes deletion using the food actual restaurant ID', async () => {
    prisma.food.findUnique.mockResolvedValue({
      id: 'food-1',
      restaurantId: 'actual-restaurant',
    });
    tx.food.findUnique.mockResolvedValue({
      id: 'food-1',
      restaurantId: 'actual-restaurant',
    });
    tx.food.delete.mockResolvedValue({ id: 'food-1' });

    await expect(service.remove('food-1', user)).resolves.toEqual({
      id: 'food-1',
    });

    expect(memberships.withPermission).toHaveBeenCalledWith(
      user,
      'actual-restaurant',
      RestaurantPermission.MANAGE_MENU,
      expect.any(Function),
    );
    expect(tx.food.delete).toHaveBeenCalledWith({
      where: { id: 'food-1' },
    });
    expect(redis.delCache).toHaveBeenCalledWith('restaurant:actual-restaurant');
  });

  it('does not delete food when menu permission is denied', async () => {
    prisma.food.findUnique.mockResolvedValue({
      id: 'food-1',
      restaurantId: 'actual-restaurant',
    });
    memberships.withPermission.mockRejectedValue(new ForbiddenException());

    await expect(service.remove('food-1', user)).rejects.toThrow(
      ForbiddenException,
    );

    expect(tx.food.delete).not.toHaveBeenCalled();
    expect(redis.delCache).not.toHaveBeenCalled();
  });

  it('returns not found when deleting a nonexistent food item', async () => {
    prisma.food.findUnique.mockResolvedValue(null);

    await expect(service.remove('missing-food', user)).rejects.toThrow(
      NotFoundException,
    );

    expect(memberships.withPermission).not.toHaveBeenCalled();
    expect(tx.food.delete).not.toHaveBeenCalled();
  });
});
