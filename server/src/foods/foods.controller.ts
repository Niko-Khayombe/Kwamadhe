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
import { FoodsService } from './foods.service';
import { CreateFoodDto, UpdateFoodDto, FoodQueryDto } from './dto/food.dto';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/jwt.strategy';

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

  @Post()
  async create(
    @Body() dto: CreateFoodDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.foodsService.create(dto, user);
    return { success: true, message: 'Food created successfully', data };
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateFoodDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.foodsService.update(id, dto, user);
    return { success: true, message: 'Food updated successfully', data };
  }

  @Delete(':id')
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.foodsService.remove(id, user);
    return { success: true, message: 'Food deleted successfully', data };
  }
}
