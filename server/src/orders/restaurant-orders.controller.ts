import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { UpdateOrderStatusDto } from './dto/order.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/jwt.strategy';

@Controller('restaurants/:restaurantId/orders')
export class RestaurantOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  async findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Param('restaurantId') restaurantId: string,
  ) {
    const data = await this.ordersService.findAllForRestaurant(
      user,
      restaurantId,
    );

    return {
      success: true,
      message: 'Restaurant orders retrieved successfully',
      data,
    };
  }

  @Patch(':orderId/status')
  async updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('restaurantId') restaurantId: string,
    @Param('orderId') orderId: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    const data = await this.ordersService.updateRestaurantOrderStatus(
      user,
      restaurantId,
      orderId,
      dto,
    );

    return {
      success: true,
      message: 'Restaurant order status updated',
      data,
    };
  }
}
