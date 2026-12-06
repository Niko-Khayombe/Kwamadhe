import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { AdminService } from './admin.service';
import { Roles } from '../common/decorators/roles.decorator';
import { OrderStatus } from '@prisma/client';
import { RestaurantMembershipsService } from '../restaurant-memberships/restaurant-memberships.service';
import { AssignOwnerDto } from '../restaurant-memberships/dto/assign-owner.dto';

@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly membershipsService: RestaurantMembershipsService,
  ) {}

  @Post('restaurants/:restaurantId/owner')
  async assignRestaurantOwner(
    @Param('restaurantId') restaurantId: string,
    @Body() dto: AssignOwnerDto,
  ) {
    const data = await this.membershipsService.assignOwner(
      restaurantId,
      dto.userId,
    );

    return {
      success: true,
      message: 'Restaurant owner assigned successfully',
      data,
    };
  }

  @Get('dashboard')
  async getDashboard() {
    const data = await this.adminService.getDashboardStats();
    return { success: true, message: 'Dashboard stats retrieved successfully', data };
  }

  @Get('dashboard/orders-by-status')
  async getOrdersByStatus() {
    const data = await this.adminService.getOrdersByStatus();
    return { success: true, message: 'Orders by status retrieved successfully', data };
  }

  @Get('dashboard/popular-foods')
  async getPopularFoods() {
    const data = await this.adminService.getPopularFoods();
    return { success: true, message: 'Popular foods retrieved successfully', data };
  }

  @Get('dashboard/sales-daily')
  async getDailySales() {
    const data = await this.adminService.getDailySales();
    return { success: true, message: 'Daily sales retrieved successfully', data };
  }

  @Get('dashboard/sales-monthly')
  async getMonthlySales() {
    const data = await this.adminService.getMonthlySales();
    return { success: true, message: 'Monthly sales retrieved successfully', data };
  }

  @Get('users')
  async listUsers() {
    const data = await this.adminService.listUsers();
    return { success: true, message: 'Users retrieved successfully', data };
  }

  @Get('orders')
  async listOrders(@Query('status') status?: OrderStatus) {
    const data = await this.adminService.listOrders(status);
    return { success: true, message: 'Orders retrieved successfully', data };
  }

  @Get('reviews')
  async listReviews() {
    const data = await this.adminService.listReviews();
    return { success: true, message: 'Reviews retrieved successfully', data };
  }
}
