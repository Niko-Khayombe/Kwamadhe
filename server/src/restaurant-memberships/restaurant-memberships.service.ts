import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  RestaurantMemberRole,
  RestaurantMemberStatus,
  RestaurantPermission,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/jwt.strategy';
import { CreateMemberDto } from './dto/create-member.dto';
import { UpdateMemberDto } from './dto/update-member.dto';

const OWNER_PERMISSIONS = Object.values(RestaurantPermission);

@Injectable()
export class RestaurantMembershipsService {
  constructor(private readonly prisma: PrismaService) {}

  private isAdmin(user: AuthenticatedUser): boolean {
    return user.role === UserRole.ADMIN;
  }

  async withPermission<T>(
    user: AuthenticatedUser,
    restaurantId: string,
    permission: RestaurantPermission,
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await this.lockRestaurant(tx, restaurantId);

      if (!this.isAdmin(user)) {
        const membership = await tx.restaurantMember.findUnique({
          where: {
            userId_restaurantId: {
              userId: user.id,
              restaurantId,
            },
          },
        });

        if (
          !membership ||
          membership.status !== RestaurantMemberStatus.ACTIVE
        ) {
          throw new ForbiddenException('Active restaurant membership required');
        }

        const permissions = this.effectivePermissions(membership);

        if (!permissions.includes(permission)) {
          throw new ForbiddenException(
            `You do not have permission to ${permission}`,
          );
        }
      }

      return operation(tx);
    });
  }

  private async lockRestaurant(
    tx: Prisma.TransactionClient,
    restaurantId: string,
  ): Promise<void> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id"
      FROM "Restaurant"
      WHERE "id" = ${restaurantId}
      FOR UPDATE
    `;

    if (rows.length === 0) {
      throw new NotFoundException('Restaurant not found');
    }
  }

  private async getActiveMembership(
    tx: Prisma.TransactionClient,
    userId: string,
    restaurantId: string,
  ) {
    return tx.restaurantMember.findUnique({
      where: {
        userId_restaurantId: {
          userId,
          restaurantId,
        },
      },
    });
  }

  private effectivePermissions(membership: {
    role: RestaurantMemberRole;
    status: RestaurantMemberStatus;
    permissions: RestaurantPermission[];
  }): RestaurantPermission[] {
    if (membership.status !== RestaurantMemberStatus.ACTIVE) {
      return [];
    }

    if (membership.role === RestaurantMemberRole.OWNER) {
      return OWNER_PERMISSIONS;
    }

    return membership.permissions;
  }

  private async authorizeMemberManagement(
    tx: Prisma.TransactionClient,
    user: AuthenticatedUser,
    restaurantId: string,
  ) {
    if (this.isAdmin(user)) {
      return {
        role: RestaurantMemberRole.OWNER,
        permissions: OWNER_PERMISSIONS,
        isAdmin: true,
      };
    }

    const membership = await this.getActiveMembership(
      tx,
      user.id,
      restaurantId,
    );

    if (!membership || membership.status !== RestaurantMemberStatus.ACTIVE) {
      throw new ForbiddenException('Active restaurant membership required');
    }

    const permissions = this.effectivePermissions(membership);

    if (
      membership.role !== RestaurantMemberRole.OWNER &&
      !permissions.includes(RestaurantPermission.MANAGE_STAFF)
    ) {
      throw new ForbiddenException(
        'You do not have permission to manage restaurant staff',
      );
    }

    if (
      membership.role !== RestaurantMemberRole.OWNER &&
      membership.role !== RestaurantMemberRole.MANAGER
    ) {
      throw new ForbiddenException(
        'You do not have permission to manage restaurant staff',
      );
    }

    return {
      role: membership.role,
      permissions,
      isAdmin: false,
    };
  }

  private assertCanGrantPermissions(
    granted: RestaurantPermission[],
    actorPermissions: RestaurantPermission[],
  ): void {
    const unauthorized = granted.filter(
      (permission) => !actorPermissions.includes(permission),
    );

    if (unauthorized.length > 0) {
      throw new ForbiddenException(
        'You cannot grant permissions you do not possess',
      );
    }
  }

  private handleDatabaseError(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        'A membership for this user and restaurant already exists',
      );
    }

    throw error;
  }

  async assignOwner(restaurantId: string, userId: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.lockRestaurant(tx, restaurantId);

        const user = await tx.user.findUnique({
          where: { id: userId },
          select: { id: true },
        });

        if (!user) {
          throw new NotFoundException('User not found');
        }

        const existingOwner = await tx.restaurantMember.findFirst({
          where: {
            restaurantId,
            role: RestaurantMemberRole.OWNER,
          },
          select: { id: true },
        });

        if (existingOwner) {
          throw new ConflictException('This restaurant already has an owner');
        }

        const existingMembership = await tx.restaurantMember.findUnique({
          where: {
            userId_restaurantId: {
              userId,
              restaurantId,
            },
          },
          select: { id: true },
        });

        if (existingMembership) {
          throw new ConflictException(
            'This user already has a membership in this restaurant',
          );
        }

        return tx.restaurantMember.create({
          data: {
            userId,
            restaurantId,
            role: RestaurantMemberRole.OWNER,
            status: RestaurantMemberStatus.ACTIVE,
            permissions: [],
          },
          select: {
            id: true,
            userId: true,
            restaurantId: true,
            role: true,
            status: true,
            permissions: true,
            createdAt: true,
            updatedAt: true,
          },
        });
      });
    } catch (error) {
      this.handleDatabaseError(error);
    }
  }

  async listMembers(restaurantId: string, user: AuthenticatedUser) {
    if (!this.isAdmin(user)) {
      const restaurant = await this.prisma.restaurant.findUnique({
        where: { id: restaurantId },
        select: { id: true },
      });

      if (!restaurant) {
        throw new NotFoundException('Restaurant not found');
      }

      const membership = await this.prisma.restaurantMember.findUnique({
        where: {
          userId_restaurantId: {
            userId: user.id,
            restaurantId,
          },
        },
      });

      if (!membership || membership.status !== RestaurantMemberStatus.ACTIVE) {
        throw new ForbiddenException('Active restaurant membership required');
      }

      const permissions = this.effectivePermissions(membership);

      if (
        membership.role !== RestaurantMemberRole.OWNER &&
        !(
          membership.role === RestaurantMemberRole.MANAGER &&
          permissions.includes(RestaurantPermission.MANAGE_STAFF)
        )
      ) {
        throw new ForbiddenException(
          'You do not have permission to view restaurant members',
        );
      }
    } else {
      const restaurant = await this.prisma.restaurant.findUnique({
        where: { id: restaurantId },
        select: { id: true },
      });

      if (!restaurant) {
        throw new NotFoundException('Restaurant not found');
      }
    }

    return this.prisma.restaurantMember.findMany({
      where: { restaurantId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        userId: true,
        restaurantId: true,
        role: true,
        status: true,
        permissions: true,
        createdAt: true,
        updatedAt: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
      },
    });
  }

  async createMember(
    restaurantId: string,
    dto: CreateMemberDto,
    user: AuthenticatedUser,
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.lockRestaurant(tx, restaurantId);

        const actor = await this.authorizeMemberManagement(
          tx,
          user,
          restaurantId,
        );

        if (
          dto.role !== RestaurantMemberRole.MANAGER &&
          dto.role !== RestaurantMemberRole.STAFF
        ) {
          throw new BadRequestException(
            'Only MANAGER or STAFF memberships can be created here',
          );
        }

        if (
          actor.role === RestaurantMemberRole.MANAGER &&
          dto.role !== RestaurantMemberRole.STAFF
        ) {
          throw new ForbiddenException('Managers can only add staff members');
        }

        const permissions = dto.permissions ?? [];

        if (
          dto.role === RestaurantMemberRole.STAFF &&
          permissions.includes(RestaurantPermission.MANAGE_STAFF)
        ) {
          throw new BadRequestException(
            'STAFF members cannot receive MANAGE_STAFF permission',
          );
        }

        this.assertCanGrantPermissions(permissions, actor.permissions);

        const targetUser = await tx.user.findUnique({
          where: { id: dto.userId },
          select: { id: true },
        });

        if (!targetUser) {
          throw new NotFoundException('User not found');
        }

        const existing = await tx.restaurantMember.findUnique({
          where: {
            userId_restaurantId: {
              userId: dto.userId,
              restaurantId,
            },
          },
          select: { id: true },
        });

        if (existing) {
          throw new ConflictException(
            'This user already has a membership in this restaurant',
          );
        }

        return tx.restaurantMember.create({
          data: {
            userId: dto.userId,
            restaurantId,
            role: dto.role,
            status: RestaurantMemberStatus.ACTIVE,
            permissions,
          },
          select: {
            id: true,
            userId: true,
            restaurantId: true,
            role: true,
            status: true,
            permissions: true,
            createdAt: true,
            updatedAt: true,
          },
        });
      });
    } catch (error) {
      this.handleDatabaseError(error);
    }
  }

  async updateMember(
    restaurantId: string,
    memberId: string,
    dto: UpdateMemberDto,
    user: AuthenticatedUser,
  ) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'At least one membership field must be provided',
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.lockRestaurant(tx, restaurantId);

        const actor = await this.authorizeMemberManagement(
          tx,
          user,
          restaurantId,
        );

        const target = await tx.restaurantMember.findFirst({
          where: {
            id: memberId,
            restaurantId,
          },
        });

        if (!target) {
          throw new NotFoundException('Restaurant member not found');
        }

        if (target.role === RestaurantMemberRole.OWNER) {
          throw new ForbiddenException(
            'Owner memberships cannot be modified here',
          );
        }

        if (target.userId === user.id) {
          throw new ForbiddenException('You cannot modify your own membership');
        }

        if (
          actor.role === RestaurantMemberRole.MANAGER &&
          target.role !== RestaurantMemberRole.STAFF
        ) {
          throw new ForbiddenException(
            'Managers can only modify staff memberships',
          );
        }

        if (
          dto.role === RestaurantMemberRole.MANAGER &&
          actor.role !== RestaurantMemberRole.OWNER
        ) {
          throw new ForbiddenException(
            'Only an owner or platform admin can assign the manager role',
          );
        }

        const resultingRole = dto.role ?? target.role;
        const resultingPermissions = dto.permissions ?? target.permissions;

        if (
          resultingRole === RestaurantMemberRole.STAFF &&
          resultingPermissions.includes(RestaurantPermission.MANAGE_STAFF)
        ) {
          throw new BadRequestException(
            'STAFF members cannot have MANAGE_STAFF permission',
          );
        }

        if (dto.permissions !== undefined) {
          this.assertCanGrantPermissions(dto.permissions, actor.permissions);
        }

        return tx.restaurantMember.update({
          where: { id: target.id },
          data: {
            ...(dto.role !== undefined && { role: dto.role }),
            ...(dto.status !== undefined && { status: dto.status }),
            ...(dto.permissions !== undefined && {
              permissions: dto.permissions,
            }),
          },
          select: {
            id: true,
            userId: true,
            restaurantId: true,
            role: true,
            status: true,
            permissions: true,
            createdAt: true,
            updatedAt: true,
          },
        });
      });
    } catch (error) {
      this.handleDatabaseError(error);
    }
  }

  async removeMember(
    restaurantId: string,
    memberId: string,
    user: AuthenticatedUser,
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.lockRestaurant(tx, restaurantId);

        const actor = await this.authorizeMemberManagement(
          tx,
          user,
          restaurantId,
        );

        const target = await tx.restaurantMember.findFirst({
          where: {
            id: memberId,
            restaurantId,
          },
        });

        if (!target) {
          throw new NotFoundException('Restaurant member not found');
        }

        if (target.role === RestaurantMemberRole.OWNER) {
          throw new ForbiddenException(
            'Owner memberships cannot be deleted here',
          );
        }

        if (target.userId === user.id) {
          throw new ForbiddenException('You cannot remove your own membership');
        }

        if (
          actor.role === RestaurantMemberRole.MANAGER &&
          target.role !== RestaurantMemberRole.STAFF
        ) {
          throw new ForbiddenException(
            'Managers can only remove staff memberships',
          );
        }

        await tx.restaurantMember.delete({
          where: { id: target.id },
        });

        return { id: target.id };
      });
    } catch (error) {
      this.handleDatabaseError(error);
    }
  }
}
