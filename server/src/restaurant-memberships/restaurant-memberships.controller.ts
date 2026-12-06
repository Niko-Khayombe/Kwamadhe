import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/jwt.strategy';
import { RestaurantMembershipsService } from './restaurant-memberships.service';
import { CreateMemberDto } from './dto/create-member.dto';
import { UpdateMemberDto } from './dto/update-member.dto';

@Controller('restaurants/:restaurantId/members')
export class RestaurantMembershipsController {
  constructor(
    private readonly membershipsService: RestaurantMembershipsService,
  ) {}

  @Get()
  async listMembers(
    @Param('restaurantId') restaurantId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.membershipsService.listMembers(
      restaurantId,
      user,
    );

    return {
      success: true,
      message: 'Restaurant members retrieved successfully',
      data,
    };
  }

  @Post()
  async createMember(
    @Param('restaurantId') restaurantId: string,
    @Body() dto: CreateMemberDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.membershipsService.createMember(
      restaurantId,
      dto,
      user,
    );

    return {
      success: true,
      message: 'Restaurant member created successfully',
      data,
    };
  }

  @Patch(':memberId')
  async updateMember(
    @Param('restaurantId') restaurantId: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateMemberDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.membershipsService.updateMember(
      restaurantId,
      memberId,
      dto,
      user,
    );

    return {
      success: true,
      message: 'Restaurant member updated successfully',
      data,
    };
  }

  @Delete(':memberId')
  async removeMember(
    @Param('restaurantId') restaurantId: string,
    @Param('memberId') memberId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.membershipsService.removeMember(
      restaurantId,
      memberId,
      user,
    );

    return {
      success: true,
      message: 'Restaurant member removed successfully',
      data,
    };
  }
}
