import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsIn,
  ValidateIf,
} from 'class-validator';
import {
  RestaurantMemberRole,
  RestaurantMemberStatus,
  RestaurantPermission,
} from '@prisma/client';

export class UpdateMemberDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(['MANAGER', 'STAFF'])
  role?: Exclude<RestaurantMemberRole, 'OWNER'>;

  @ValidateIf((_object, value) => value !== undefined)
  @IsIn([
    RestaurantMemberStatus.ACTIVE,
    RestaurantMemberStatus.SUSPENDED,
  ])
  status?: Exclude<RestaurantMemberStatus, 'PENDING'>;

  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(5)
  @IsEnum(RestaurantPermission, { each: true })
  permissions?: RestaurantPermission[];
}
