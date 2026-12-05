import { Controller, Get, Post, Patch, Delete, Param, Body, Query } from '@nestjs/common';
import { CouponsService } from './coupons.service';
import { ValidateCouponDto } from './dto/validate-coupon.dto';
import { CreateCouponDto, UpdateCouponDto } from './dto/coupon.dto';
import { Roles } from '../common/decorators/roles.decorator';

@Controller('coupons')
export class CouponsController {
  constructor(private readonly couponsService: CouponsService) {}

  // Lets the checkout page preview a discount before placing the order.
  // The same validation runs again, authoritatively, inside OrdersService.create.
  @Get('validate')
  async validate(@Query() query: ValidateCouponDto) {
    const data = await this.couponsService.validate(query.code, query.subtotal);
    return { success: true, message: 'Coupon is valid', data };
  }

  @Roles('ADMIN')
  @Get()
  async findAll() {
    const data = await this.couponsService.findAll();
    return { success: true, message: 'Coupons retrieved successfully', data };
  }

  @Roles('ADMIN')
  @Post()
  async create(@Body() dto: CreateCouponDto) {
    const data = await this.couponsService.create(dto);
    return { success: true, message: 'Coupon created successfully', data };
  }

  @Roles('ADMIN')
  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateCouponDto) {
    const data = await this.couponsService.update(id, dto);
    return { success: true, message: 'Coupon updated successfully', data };
  }

  @Roles('ADMIN')
  @Delete(':id')
  async remove(@Param('id') id: string) {
    const data = await this.couponsService.remove(id);
    return { success: true, message: 'Coupon deleted successfully', data };
  }
}
