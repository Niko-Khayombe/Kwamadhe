import {
  IsString,
  MinLength,
  MaxLength,
  IsOptional,
  IsUrl,
  IsInt,
  Min,
  IsBoolean,
  IsNumber,
  IsUUID,
  IsIn,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateFoodDto {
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
  imageUrl?: string;

  @IsNumber()
  @Min(0)
  price: number;

  @IsUUID()
  categoryId: string;

  @IsUUID()
  restaurantId: string;

  @IsInt()
  @Min(1)
  preparationTime: number;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;
}

export class UpdateFoodDto {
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
  imageUrl?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  preparationTime?: number;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;
}

const SORT_OPTIONS = ['popularity', 'price_asc', 'price_desc', 'rating'] as const;
export type FoodSortOption = (typeof SORT_OPTIONS)[number];

export class FoodQueryDto {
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
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @IsUUID()
  restaurantId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minRating?: number;

  @IsOptional()
  @IsIn(SORT_OPTIONS)
  sort?: FoodSortOption;
}
