import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsIn,
  ValidateIf,
  IsUUID,
} from 'class-validator';
import {
  RestaurantMemberRole,
  RestaurantPermission,
} from '@prisma/client';

export class CreateMemberDto {
  @IsUUID()
  userId: string;

  @IsIn([RestaurantMemberRole.MANAGER, RestaurantMemberRole.STAFF])
  role: Exclude<RestaurantMemberRole, 'OWNER'>;

  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(5)
  @IsEnum(RestaurantPermission, { each: true })
  permissions?: RestaurantPermission[] = [];
}
