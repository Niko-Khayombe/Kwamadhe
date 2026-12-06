import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Headers,
} from '@nestjs/common';
import { OrdersService } from './orders.service';
import { CreateOrderDto, UpdateOrderStatusDto } from './dto/order.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/jwt.strategy';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateOrderDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const data = await this.ordersService.create(user.id, dto, idempotencyKey);
    return { success: true, message: 'Order placed successfully', data };
  }

  @Get()
  async findAll(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.ordersService.findAllForUser(user.id);
    return { success: true, message: 'Orders retrieved successfully', data };
  }

  @Get(':id')
  async findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    const data = await this.ordersService.findOne(user.id, user.role, id);
    return { success: true, message: 'Order retrieved successfully', data };
  }

  @Roles('ADMIN')
  @Patch(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    const data = await this.ordersService.updateStatus(id, dto);
    return { success: true, message: 'Order status updated', data };
  }

  @Post(':id/cancel')
  async cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    const data = await this.ordersService.cancel(user.id, id);
    return { success: true, message: 'Order cancelled', data };
  }
}
