import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { CreateFoodDto, UpdateFoodDto, FoodQueryDto } from './dto/food.dto';
import { transformDecimals } from '../common/interceptors/decimal.interceptor';

const LIST_CACHE_TTL_SECONDS = 60;

@Injectable()
export class FoodsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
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

  async findAll(query: FoodQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const cacheKey = `foods:list:${JSON.stringify(query)}`;

    const cached = await this.redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    const where: Prisma.FoodWhereInput = {
      isAvailable: true,
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: Prisma.QueryMode.insensitive } },
              { restaurant: { name: { contains: query.search, mode: Prisma.QueryMode.insensitive } } },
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
      ...(query.minRating !== undefined ? { rating: { gte: query.minRating } } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.food.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: this.buildOrderBy(query.sort),
        include: { category: true, restaurant: { select: { id: true, name: true, deliveryFee: true } } },
      }),
      this.prisma.food.count({ where }),
    ]);

    const result = { items, total, page, limit, totalPages: Math.ceil(total / limit) };
    await this.redis.set(cacheKey, JSON.stringify(transformDecimals(result)), LIST_CACHE_TTL_SECONDS);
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

  async create(dto: CreateFoodDto) {
    return this.prisma.food.create({ data: dto });
  }

  async update(id: string, dto: UpdateFoodDto) {
    await this.ensureExists(id);
    return this.prisma.food.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.ensureExists(id);
    await this.prisma.food.delete({ where: { id } });
    return { id };
  }

  private async ensureExists(id: string) {
    const exists = await this.prisma.food.findUnique({ where: { id }, select: { id: true } });
    if (!exists) {
      throw new NotFoundException('Food not found');
    }
  }
}
