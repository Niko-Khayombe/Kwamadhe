import { Module } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { RestaurantMembershipsModule } from '../restaurant-memberships/restaurant-memberships.module';

@Module({
  imports: [RestaurantMembershipsModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
