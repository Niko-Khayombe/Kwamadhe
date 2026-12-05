import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { CreateFavoriteDto } from './dto/favorite.dto';

@Injectable()
export class FavoritesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(userId: string) {
    return this.prisma.favorite.findMany({
      where: { userId },
      include: { food: true, restaurant: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(userId: string, dto: CreateFavoriteDto) {
    if (dto.type === 'FOOD' && !dto.foodId) {
      throw new BadRequestException('foodId is required when type is FOOD');
    }
    if (dto.type === 'RESTAURANT' && !dto.restaurantId) {
      throw new BadRequestException('restaurantId is required when type is RESTAURANT');
    }

    try {
      return await this.prisma.favorite.create({
        data: {
          userId,
          type: dto.type,
          foodId: dto.type === 'FOOD' ? dto.foodId : undefined,
          restaurantId: dto.type === 'RESTAURANT' ? dto.restaurantId : undefined,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('This item is already in your favorites');
      }
      throw error;
    }
  }

  async remove(userId: string, id: string) {
    const favorite = await this.prisma.favorite.findUnique({ where: { id } });
    if (!favorite || favorite.userId !== userId) {
      throw new NotFoundException('Favorite not found');
    }
    await this.prisma.favorite.delete({ where: { id } });
    return { id };
  }
}
