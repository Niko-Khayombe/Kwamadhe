import { Module } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { OrdersController } from './orders.controller';
import { RestaurantOrdersController } from './restaurant-orders.controller';
import { CouponsModule } from '../coupons/coupons.module';
import { RestaurantMembershipsModule } from '../restaurant-memberships/restaurant-memberships.module';

@Module({
  imports: [CouponsModule, RestaurantMembershipsModule],
  controllers: [OrdersController, RestaurantOrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
