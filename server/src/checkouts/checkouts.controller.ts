import {
  BadRequestException,
  Controller,
  Headers,
  Get,
  Param,
  Post,
  Body,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/jwt.strategy';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { CheckoutsService } from './checkouts.service';

@Controller('checkouts')
export class CheckoutsController {
  constructor(private readonly checkoutsService: CheckoutsService) {}

  @Get(':id')
  async findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    const data = await this.checkoutsService.findOne(user.id, id);

    return {
      success: true,
      message: 'Checkout retrieved successfully',
      data,
    };
  }

  @Post()
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCheckoutDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    if (!idempotencyKey || idempotencyKey.length > 255) {
      throw new BadRequestException(
        'A valid idempotency-key header is required',
      );
    }

    const data = await this.checkoutsService.create(
      user.id,
      dto,
      idempotencyKey,
    );

    return {
      success: true,
      message: 'Checkout created successfully',
      data,
    };
  }

}
