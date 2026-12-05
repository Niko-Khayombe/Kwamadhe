import { Controller, Get, Post, Patch, Delete, Param, Body } from '@nestjs/common';
import { CartService } from './cart.service';
import { AddCartItemDto, UpdateCartItemDto } from './dto/cart.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/jwt.strategy';

@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  async getCart(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.cartService.getCart(user.id);
    return { success: true, message: 'Cart retrieved successfully', data };
  }

  @Post('items')
  async addItem(@CurrentUser() user: AuthenticatedUser, @Body() dto: AddCartItemDto) {
    const data = await this.cartService.addItem(user.id, dto);
    return { success: true, message: 'Item added to cart', data };
  }

  @Patch('items/:id')
  async updateItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    const data = await this.cartService.updateItem(user.id, id, dto);
    return { success: true, message: 'Cart item updated', data };
  }

  @Delete('items/:id')
  async removeItem(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    const data = await this.cartService.removeItem(user.id, id);
    return { success: true, message: 'Item removed from cart', data };
  }

  @Delete()
  async clearCart(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.cartService.clearCart(user.id);
    return { success: true, message: 'Cart cleared', data };
  }
}
