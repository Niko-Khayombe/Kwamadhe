import { Controller, Get, Post, Patch, Param, Body, Req, Headers, ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto, WebhookConfirmationDto, AdminUpdatePaymentStatusDto } from './dto/payment.dto';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/jwt.strategy';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  async create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePaymentDto) {
    const data = await this.paymentsService.create(user.id, dto);
    return { success: true, message: 'Payment created successfully', data };
  }

  @Get('order/:orderId')
  async findByOrder(@CurrentUser() user: AuthenticatedUser, @Param('orderId') orderId: string) {
    const data = await this.paymentsService.findByOrder(user.id, user.role, orderId);
    return { success: true, message: 'Payment retrieved successfully', data };
  }

  // Called by the payment gateway, never by the frontend. Signed with
  // PAYMENT_WEBHOOK_SECRET; unsigned or badly-signed requests are rejected
  // before the payload is even trusted enough to validate as a DTO.
  @Public()
  @Post('webhook')
  async handleWebhook(
    @Req() req: Request & { rawBody?: Buffer },
    @Headers('x-webhook-signature') signature: string | undefined,
    @Body() dto: WebhookConfirmationDto,
  ) {
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(dto));
    const isValid = this.paymentsService.verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      throw new ForbiddenException('Invalid webhook signature');
    }
    const data = await this.paymentsService.handleWebhookConfirmation(dto);
    return { success: true, message: 'Payment status updated', data };
  }

  @Roles('ADMIN')
  @Patch(':id/status')
  async adminUpdateStatus(@Param('id') id: string, @Body() dto: AdminUpdatePaymentStatusDto) {
    const data = await this.paymentsService.adminUpdateStatus(id, dto);
    return { success: true, message: 'Payment status updated', data };
  }
}
