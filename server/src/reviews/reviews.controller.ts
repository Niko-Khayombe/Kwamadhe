import { Controller, Get, Post, Patch, Delete, Param, Body } from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto, UpdateReviewDto } from './dto/review.dto';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/jwt.strategy';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Public()
  @Get('food/:foodId')
  async findForFood(@Param('foodId') foodId: string) {
    const data = await this.reviewsService.findForFood(foodId);
    return { success: true, message: 'Reviews retrieved successfully', data };
  }

  @Post()
  async create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateReviewDto) {
    const data = await this.reviewsService.create(user.id, dto);
    return { success: true, message: 'Review submitted successfully', data };
  }

  @Patch(':id')
  async update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateReviewDto) {
    const data = await this.reviewsService.update(user.id, id, dto);
    return { success: true, message: 'Review updated successfully', data };
  }

  @Delete(':id')
  async remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    const data = await this.reviewsService.remove(user.id, id);
    return { success: true, message: 'Review deleted successfully', data };
  }
}
