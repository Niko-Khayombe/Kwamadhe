import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
} from '@nestjs/common';
import { RestaurantsService } from './restaurants.service';
import {
  CreateRestaurantDto,
  UpdateRestaurantDto,
  RestaurantQueryDto,
} from './dto/restaurant.dto';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/jwt.strategy';

@Controller('restaurants')
export class RestaurantsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @Public()
  @Get()
  async findAll(@Query() query: RestaurantQueryDto) {
    const data = await this.restaurantsService.findAll(query);
    return {
      success: true,
      message: 'Restaurants retrieved successfully',
      data,
    };
  }

  @Public()
  @Get(':id')
  async findOne(@Param('id') id: string) {
    const data = await this.restaurantsService.findOne(id);
    return {
      success: true,
      message: 'Restaurant retrieved successfully',
      data,
    };
  }

  @Roles('ADMIN')
  @Post()
  async create(@Body() dto: CreateRestaurantDto) {
    const data = await this.restaurantsService.create(dto);
    return { success: true, message: 'Restaurant created successfully', data };
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateRestaurantDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.restaurantsService.update(id, dto, user);
    return { success: true, message: 'Restaurant updated successfully', data };
  }

  @Roles('ADMIN')
  @Delete(':id')
  async remove(@Param('id') id: string) {
    const data = await this.restaurantsService.remove(id);
    return { success: true, message: 'Restaurant deleted successfully', data };
  }
}
