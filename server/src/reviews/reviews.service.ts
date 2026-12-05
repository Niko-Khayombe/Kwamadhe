import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReviewDto, UpdateReviewDto } from './dto/review.dto';

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  private async recalculateFoodRating(foodId: string) {
    const aggregate = await this.prisma.review.aggregate({
      where: { foodId },
      _avg: { rating: true },
    });
    await this.prisma.food.update({
      where: { id: foodId },
      data: { rating: aggregate._avg.rating ?? 0 },
    });
  }

  findForFood(foodId: string) {
    return this.prisma.review.findMany({
      where: { foodId },
      include: { user: { select: { firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(userId: string, dto: CreateReviewDto) {
    const orderItem = await this.prisma.orderItem.findUnique({
      where: { id: dto.orderItemId },
      include: { order: true, review: true },
    });

    if (!orderItem || orderItem.order.userId !== userId) {
      throw new NotFoundException('Order item not found');
    }
    // Prevents reviewing food that hasn't actually been purchased/delivered.
    if (orderItem.order.status !== 'DELIVERED') {
      throw new BadRequestException('You can only review items from delivered orders');
    }
    // The unique constraint on Review.orderItemId is the ultimate guard —
    // this check just gives a clearer error message than a raw P2002.
    if (orderItem.review) {
      throw new BadRequestException('You have already reviewed this item');
    }

    const review = await this.prisma.review.create({
      data: {
        userId,
        foodId: orderItem.foodId,
        orderItemId: orderItem.id,
        rating: dto.rating,
        comment: dto.comment,
      },
    });

    await this.recalculateFoodRating(orderItem.foodId);
    return review;
  }

  async update(userId: string, id: string, dto: UpdateReviewDto) {
    const review = await this.prisma.review.findUnique({ where: { id } });
    if (!review || review.userId !== userId) {
      throw new NotFoundException('Review not found');
    }

    const updated = await this.prisma.review.update({ where: { id }, data: dto });
    await this.recalculateFoodRating(review.foodId);
    return updated;
  }

  async remove(userId: string, id: string) {
    const review = await this.prisma.review.findUnique({ where: { id } });
    if (!review || review.userId !== userId) {
      throw new NotFoundException('Review not found');
    }

    await this.prisma.review.delete({ where: { id } });
    await this.recalculateFoodRating(review.foodId);
    return { id };
  }
}
