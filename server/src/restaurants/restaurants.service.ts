import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import {
  CreateRestaurantDto,
  UpdateRestaurantDto,
  RestaurantQueryDto,
} from './dto/restaurant.dto';
import { Prisma, RestaurantPermission } from '@prisma/client';
import { transformDecimals } from '../common/interceptors/decimal.interceptor';
import { RestaurantMembershipsService } from '../restaurant-memberships/restaurant-memberships.service';
import type { AuthenticatedUser } from '../auth/jwt.strategy';

const LIST_CACHE_TTL_SECONDS = 60;
const DETAIL_CACHE_TTL_SECONDS = 120;

@Injectable()
export class RestaurantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly membershipsService: RestaurantMembershipsService,
  ) {}

  private async invalidateCaches(id?: string) {
    // Simple invalidation: list pages are short-lived (60s) so we only need to
    // clear the detail cache immediately; list cache expires on its own.
    if (id) {
      await this.redis.delCache(`restaurant:${id}`);
    }
  }

  async findAll(query: RestaurantQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const cacheKey = `restaurants:list:${page}:${limit}:${query.search ?? ''}:${query.cuisineType ?? ''}`;

    const cached = await this.redis.getCache(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    const where: Prisma.RestaurantWhereInput = {
      ...(query.search
        ? {
            name: {
              contains: query.search,
              mode: Prisma.QueryMode.insensitive,
            },
          }
        : {}),
      ...(query.cuisineType ? { cuisineType: query.cuisineType } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.restaurant.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { rating: 'desc' },
      }),
      this.prisma.restaurant.count({ where }),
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
    const cacheKey = `restaurant:${id}`;
    const cached = await this.redis.getCache(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id },
      include: {
        foods: { where: { isAvailable: true }, include: { category: true } },
      },
    });
    if (!restaurant) {
      throw new NotFoundException('Restaurant not found');
    }

    await this.redis.setCache(
      cacheKey,
      JSON.stringify(transformDecimals(restaurant)),
      DETAIL_CACHE_TTL_SECONDS,
    );
    return restaurant;
  }

  async create(dto: CreateRestaurantDto) {
    return this.prisma.restaurant.create({ data: dto });
  }

  async update(id: string, dto: UpdateRestaurantDto, user: AuthenticatedUser) {
    const updated = await this.membershipsService.withPermission(
      user,
      id,
      RestaurantPermission.MANAGE_RESTAURANT,
      (tx) =>
        tx.restaurant.update({
          where: { id },
          data: dto,
        }),
    );

    await this.invalidateCaches(id);
    return updated;
  }

  async remove(id: string) {
    await this.ensureExists(id);
    await this.prisma.restaurant.delete({ where: { id } });
    await this.invalidateCaches(id);
    return { id };
  }

  private async ensureExists(id: string) {
    const exists = await this.prisma.restaurant.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) {
      throw new NotFoundException('Restaurant not found');
    }
  }
}
