import { IsString, MinLength, MaxLength, IsOptional, IsUrl, IsInt, Min, IsBoolean, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateRestaurantDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  description: string;

  @IsOptional()
  @IsUrl()
  logoUrl?: string;

  @IsOptional()
  @IsUrl()
  coverImageUrl?: string;

  @IsString()
  @MinLength(1)
  location: string;

  @IsString()
  @MinLength(1)
  cuisineType: string;

  @IsInt()
  @Min(1)
  deliveryTimeMin: number;

  @IsInt()
  @Min(1)
  deliveryTimeMax: number;

  @IsNumber()
  @Min(0)
  deliveryFee: number;

  @IsOptional()
  @IsString()
  openingHours?: string;
}

export class UpdateRestaurantDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsUrl()
  logoUrl?: string;

  @IsOptional()
  @IsUrl()
  coverImageUrl?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  cuisineType?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  deliveryTimeMin?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  deliveryTimeMax?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  deliveryFee?: number;

  @IsOptional()
  @IsString()
  openingHours?: string;

  @IsOptional()
  @IsBoolean()
  isOpen?: boolean;
}

export class RestaurantQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 20;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  cuisineType?: string;
}
