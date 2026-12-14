import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, RestaurantPermission } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { CreateFoodDto, UpdateFoodDto, FoodQueryDto } from './dto/food.dto';
import { transformDecimals } from '../common/interceptors/decimal.interceptor';
import { RestaurantMembershipsService } from '../restaurant-memberships/restaurant-memberships.service';
import type { AuthenticatedUser } from '../auth/jwt.strategy';

const LIST_CACHE_TTL_SECONDS = 60;

@Injectable()
export class FoodsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly membershipsService: RestaurantMembershipsService,
  ) {}

  private buildOrderBy(sort?: string): Prisma.FoodOrderByWithRelationInput {
    switch (sort) {
      case 'price_asc':
        return { price: 'asc' };
      case 'price_desc':
        return { price: 'desc' };
      case 'rating':
        return { rating: 'desc' };
      case 'popularity':
        // No order-count aggregate exists yet (lands with the Orders module) —
        // rating is the best available proxy for now.
        return { rating: 'desc' };
      default:
        return { createdAt: 'desc' };
    }
  }

  private async invalidateRestaurantDetailCache(restaurantId: string) {
    await this.redis.delCache(`restaurant:${restaurantId}`);
  }

  async findAll(query: FoodQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const cacheKey = `foods:list:${JSON.stringify(query)}`;

    const cached = await this.redis.getCache(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    const where: Prisma.FoodWhereInput = {
      isAvailable: true,
      ...(query.search
        ? {
            OR: [
              {
                name: {
                  contains: query.search,
                  mode: Prisma.QueryMode.insensitive,
                },
              },
              {
                restaurant: {
                  name: {
                    contains: query.search,
                    mode: Prisma.QueryMode.insensitive,
                  },
                },
              },
            ],
          }
        : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.restaurantId ? { restaurantId: query.restaurantId } : {}),
      ...(query.minPrice !== undefined || query.maxPrice !== undefined
        ? {
            price: {
              ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
              ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
            },
          }
        : {}),
      ...(query.minRating !== undefined
        ? { rating: { gte: query.minRating } }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.food.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: this.buildOrderBy(query.sort),
        include: {
          category: true,
          restaurant: { select: { id: true, name: true, deliveryFee: true } },
        },
      }),
      this.prisma.food.count({ where }),
    ]);

    const result = {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
    await this.redis.setCache(
      cacheKey,
      JSON.stringify(transformDecimals(result)),
      LIST_CACHE_TTL_SECONDS,
    );
    return result;
  }

  async findOne(id: string) {
    const food = await this.prisma.food.findUnique({
      where: { id },
      include: { category: true, restaurant: true },
    });
    if (!food) {
      throw new NotFoundException('Food not found');
    }
    return food;
  }

  async create(dto: CreateFoodDto, user: AuthenticatedUser) {
    const created = await this.membershipsService.withPermission(
      user,
      dto.restaurantId,
      RestaurantPermission.MANAGE_MENU,
      (tx) => tx.food.create({ data: dto }),
    );

    await this.invalidateRestaurantDetailCache(dto.restaurantId);
    return created;
  }

  async update(id: string, dto: UpdateFoodDto, user: AuthenticatedUser) {
    const food = await this.prisma.food.findUnique({
      where: { id },
      select: { id: true, restaurantId: true },
    });

    if (!food) {
      throw new NotFoundException('Food not found');
    }

    const updated = await this.membershipsService.withPermission(
      user,
      food.restaurantId,
      RestaurantPermission.MANAGE_MENU,
      async (tx) => {
        const currentFood = await tx.food.findUnique({
          where: { id },
          select: { id: true, restaurantId: true },
        });

        if (!currentFood || currentFood.restaurantId !== food.restaurantId) {
          throw new NotFoundException('Food not found');
        }

        return tx.food.update({
          where: { id },
          data: dto,
        });
      },
    );

    await this.invalidateRestaurantDetailCache(food.restaurantId);
    return updated;
  }

  async remove(id: string, user: AuthenticatedUser) {
    const food = await this.prisma.food.findUnique({
      where: { id },
      select: { id: true, restaurantId: true },
    });

    if (!food) {
      throw new NotFoundException('Food not found');
    }

    await this.membershipsService.withPermission(
      user,
      food.restaurantId,
      RestaurantPermission.MANAGE_MENU,
      async (tx) => {
        const currentFood = await tx.food.findUnique({
          where: { id },
          select: { id: true, restaurantId: true },
        });

        if (!currentFood || currentFood.restaurantId !== food.restaurantId) {
          throw new NotFoundException('Food not found');
        }

        await tx.food.delete({ where: { id } });
      },
    );

    await this.invalidateRestaurantDetailCache(food.restaurantId);
    return { id };
  }
}
