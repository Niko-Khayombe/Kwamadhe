import { Module } from '@nestjs/common';
import { FoodsService } from './foods.service';
import { FoodsController } from './foods.controller';
import { RestaurantMembershipsModule } from '../restaurant-memberships/restaurant-memberships.module';

@Module({
  imports: [RestaurantMembershipsModule],
  controllers: [FoodsController],
  providers: [FoodsService],
  exports: [FoodsService],
})
export class FoodsModule {}
