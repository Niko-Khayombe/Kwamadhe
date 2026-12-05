import { Controller, Get, Post, Delete, Param, Body } from '@nestjs/common';
import { FavoritesService } from './favorites.service';
import { CreateFavoriteDto } from './dto/favorite.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/jwt.strategy';

@Controller('favorites')
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Get()
  async findAll(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.favoritesService.findAll(user.id);
    return { success: true, message: 'Favorites retrieved successfully', data };
  }

  @Post()
  async create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateFavoriteDto) {
    const data = await this.favoritesService.create(user.id, dto);
    return { success: true, message: 'Added to favorites', data };
  }

  @Delete(':id')
  async remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    const data = await this.favoritesService.remove(user.id, id);
    return { success: true, message: 'Removed from favorites', data };
  }
}
