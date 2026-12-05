import { IsEnum, IsUUID, ValidateIf } from 'class-validator';

export class CreateFavoriteDto {
  @IsEnum(['FOOD', 'RESTAURANT'])
  type: 'FOOD' | 'RESTAURANT';

  @ValidateIf((dto: CreateFavoriteDto) => dto.type === 'FOOD')
  @IsUUID()
  foodId?: string;

  @ValidateIf((dto: CreateFavoriteDto) => dto.type === 'RESTAURANT')
  @IsUUID()
  restaurantId?: string;
}
