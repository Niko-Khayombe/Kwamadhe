import { Controller, Get, Post, Patch, Delete, Param, Body, Query } from '@nestjs/common';
import { RestaurantsService } from './restaurants.service';
import { CreateRestaurantDto, UpdateRestaurantDto, RestaurantQueryDto } from './dto/restaurant.dto';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';

@Controller('restaurants')
export class RestaurantsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @Public()
  @Get()
  async findAll(@Query() query: RestaurantQueryDto) {
    const data = await this.restaurantsService.findAll(query);
    return { success: true, message: 'Restaurants retrieved successfully', data };
  }

  @Public()
  @Get(':id')
  async findOne(@Param('id') id: string) {
    const data = await this.restaurantsService.findOne(id);
    return { success: true, message: 'Restaurant retrieved successfully', data };
  }

  @Roles('ADMIN')
  @Post()
  async create(@Body() dto: CreateRestaurantDto) {
    const data = await this.restaurantsService.create(dto);
    return { success: true, message: 'Restaurant created successfully', data };
  }

  @Roles('ADMIN')
  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateRestaurantDto) {
    const data = await this.restaurantsService.update(id, dto);
    return { success: true, message: 'Restaurant updated successfully', data };
  }

  @Roles('ADMIN')
  @Delete(':id')
  async remove(@Param('id') id: string) {
    const data = await this.restaurantsService.remove(id);
    return { success: true, message: 'Restaurant deleted successfully', data };
  }
}
