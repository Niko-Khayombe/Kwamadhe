import { Controller, Get, Post, Patch, Delete, Param, Body, Query } from '@nestjs/common';
import { FoodsService } from './foods.service';
import { CreateFoodDto, UpdateFoodDto, FoodQueryDto } from './dto/food.dto';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';

@Controller('foods')
export class FoodsController {
  constructor(private readonly foodsService: FoodsService) {}

  @Public()
  @Get()
  async findAll(@Query() query: FoodQueryDto) {
    const data = await this.foodsService.findAll(query);
    return { success: true, message: 'Foods retrieved successfully', data };
  }

  @Public()
  @Get(':id')
  async findOne(@Param('id') id: string) {
    const data = await this.foodsService.findOne(id);
    return { success: true, message: 'Food retrieved successfully', data };
  }

  // Only administrators may create, update, or delete food items (spec section 8).
  @Roles('ADMIN')
  @Post()
  async create(@Body() dto: CreateFoodDto) {
    const data = await this.foodsService.create(dto);
    return { success: true, message: 'Food created successfully', data };
  }

  @Roles('ADMIN')
  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateFoodDto) {
    const data = await this.foodsService.update(id, dto);
    return { success: true, message: 'Food updated successfully', data };
  }

  @Roles('ADMIN')
  @Delete(':id')
  async remove(@Param('id') id: string) {
    const data = await this.foodsService.remove(id);
    return { success: true, message: 'Food deleted successfully', data };
  }
}
