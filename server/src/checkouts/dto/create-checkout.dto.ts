import {
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateCheckoutDto {
  @IsUUID()
  addressId: string;

  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(30)
  couponCode?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(30)
  paymentMethod: string;
}
