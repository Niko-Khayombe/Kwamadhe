import { Module } from '@nestjs/common';
import { ChatService } from './chat.service';
import { ChatController } from './chat.controller';
import { FoodsModule } from '../foods/foods.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';

@Module({
  imports: [FoodsModule, RestaurantsModule],
  controllers: [ChatController],
  providers: [ChatService],
})
export class ChatModule {}
