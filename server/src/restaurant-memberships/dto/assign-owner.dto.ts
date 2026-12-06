import { IsUUID } from 'class-validator';

export class AssignOwnerDto {
  @IsUUID()
  userId: string;
}
