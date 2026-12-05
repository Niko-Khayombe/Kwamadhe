import { IsString, MinLength, IsNumber, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class ValidateCouponDto {
  @IsString()
  @MinLength(1)
  code: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  subtotal: number;
}
