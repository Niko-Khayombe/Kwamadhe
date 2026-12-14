import {
  IsUUID,
  IsString,
  MinLength,
  IsEnum,
  IsOptional,
  MaxLength,
} from 'class-validator';
import { PaymentStatus } from '@prisma/client';

export class CreatePaymentDto {
  @IsUUID()
  orderId: string;

  @IsString()
  @MinLength(1)
  method: string; // "MPESA" | "CARD" | "STRIPE" — free-form to allow adding providers later
}

// Payload a real payment gateway's webhook would POST. Never accepted from
// the browser — see PaymentsController.handleWebhook, which requires a valid
// HMAC signature over the raw body before touching this.
export class WebhookConfirmationDto {
  @IsOptional()
  @IsUUID()
  orderId?: string;

  @IsOptional()
  @IsUUID()
  checkoutId?: string;

  @IsEnum(PaymentStatus)
  status: PaymentStatus;

  @IsOptional()
  @IsString()
  providerRef?: string;
}

export class AdminUpdatePaymentStatusDto {
  @IsEnum(PaymentStatus)
  status: PaymentStatus;

  @IsOptional()
  @IsString()
  providerRef?: string;
}

export class InitiateMpesaPaymentDto {
  @IsString()
  @MinLength(9)
  @MaxLength(16)
  phoneNumber: string;
}
