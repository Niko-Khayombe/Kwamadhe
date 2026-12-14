import { ForbiddenException } from '@nestjs/common';
import { RestaurantPermission, UserRole } from '@prisma/client';
import { RestaurantsService } from './restaurants.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { RestaurantMembershipsService } from '../restaurant-memberships/restaurant-memberships.service';
import type { AuthenticatedUser } from '../auth/jwt.strategy';
import type { UpdateRestaurantDto } from './dto/restaurant.dto';

describe('RestaurantsService authorization', () => {
  const user: AuthenticatedUser = {
    id: 'user-1',
    email: 'owner@example.com',
    role: UserRole.CUSTOMER,
  };

  const prisma = {};

  const tx = {
    restaurant: {
      update: jest.fn(),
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

  let service: RestaurantsService;

  beforeEach(() => {
    jest.resetAllMocks();
    memberships.withPermission.mockImplementation(
      (_user, _restaurantId, _permission, operation) => operation(tx),
    );
    service = new RestaurantsService(
      prisma as unknown as PrismaService,
      redis as unknown as RedisService,
      memberships as unknown as RestaurantMembershipsService,
    );
  });

  it('requires MANAGE_RESTAURANT before updating a restaurant', async () => {
    const dto: UpdateRestaurantDto = { name: 'Updated Restaurant' };
    const updated = { id: 'restaurant-1', name: dto.name };

    tx.restaurant.update.mockResolvedValue(updated);

    await expect(service.update('restaurant-1', dto, user)).resolves.toEqual(
      updated,
    );

    expect(memberships.withPermission).toHaveBeenCalledWith(
      user,
      'restaurant-1',
      RestaurantPermission.MANAGE_RESTAURANT,
      expect.any(Function),
    );
    expect(tx.restaurant.update).toHaveBeenCalledWith({
      where: { id: 'restaurant-1' },
      data: dto,
    });
    expect(redis.delCache).toHaveBeenCalledWith('restaurant:restaurant-1');
  });

  it('does not update a restaurant when permission is denied', async () => {
    memberships.withPermission.mockRejectedValue(new ForbiddenException());

    await expect(
      service.update('restaurant-1', { name: 'Unauthorized' }, user),
    ).rejects.toThrow(ForbiddenException);

    expect(tx.restaurant.update).not.toHaveBeenCalled();
    expect(redis.delCache).not.toHaveBeenCalled();
  });
});
