import {
  Body,
  Controller,
  ForbiddenException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import type { AuthenticatedUser } from '../auth/jwt.strategy';
import { InitiateMpesaPaymentDto } from './dto/payment.dto';
import { MpesaService } from './mpesa.service';

@Controller('payments')
export class MpesaController {
  constructor(private readonly mpesaService: MpesaService) {}

  @Post('checkout/:checkoutId/mpesa')
  async initiate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('checkoutId') checkoutId: string,
    @Body() body: InitiateMpesaPaymentDto,
  ) {
    const data = await this.mpesaService.initiateCheckoutPayment(
      user.id,
      checkoutId,
      body.phoneNumber,
    );
    return { success: true, message: 'M-Pesa payment request initiated', data };
  }

  @Public()
  @Post('mpesa/callback')
  async callback(
    @Query('token') token: string | undefined,
    @Body() payload: Record<string, unknown>,
  ) {
    if (!this.mpesaService.verifyCallbackToken(token)) {
      throw new ForbiddenException('Invalid M-Pesa callback token');
    }
    const data = await this.mpesaService.handleCallback(payload);
    return { ResultCode: 0, ResultDesc: 'Accepted', data };
  }
}
