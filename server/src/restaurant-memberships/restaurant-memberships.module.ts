import { Module } from '@nestjs/common';
import { RestaurantMembershipsController } from './restaurant-memberships.controller';
import { RestaurantMembershipsService } from './restaurant-memberships.service';

@Module({
  controllers: [RestaurantMembershipsController],
  providers: [RestaurantMembershipsService],
  exports: [RestaurantMembershipsService],
})
export class RestaurantMembershipsModule {}
