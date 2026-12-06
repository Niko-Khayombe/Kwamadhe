import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  RestaurantMemberRole,
  RestaurantMemberStatus,
  RestaurantPermission,
  UserRole,
} from '@prisma/client';
import { RestaurantMembershipsService } from './restaurant-memberships.service';
import { PrismaService } from '../prisma/prisma.service';

describe('RestaurantMembershipsService', () => {
  let service: RestaurantMembershipsService;
  let prisma: any;
  let tx: any;

  const restaurantId = 'restaurant-1';
  const admin = {
    id: 'admin-1',
    email: 'admin@example.com',
    role: UserRole.ADMIN,
  };
  const owner = {
    id: 'owner-1',
    email: 'owner@example.com',
    role: UserRole.CUSTOMER,
  };
  const manager = {
    id: 'manager-1',
    email: 'manager@example.com',
    role: UserRole.CUSTOMER,
  };

  const activeOwnerMembership = {
    id: 'membership-owner',
    userId: owner.id,
    restaurantId,
    role: RestaurantMemberRole.OWNER,
    status: RestaurantMemberStatus.ACTIVE,
    permissions: [],
  };

  const activeManagerMembership = {
    id: 'membership-manager',
    userId: manager.id,
    restaurantId,
    role: RestaurantMemberRole.MANAGER,
    status: RestaurantMemberStatus.ACTIVE,
    permissions: [RestaurantPermission.MANAGE_STAFF],
  };

  beforeEach(() => {
    tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: restaurantId }]),
      user: {
        findUnique: jest.fn(),
      },
      restaurantMember: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };

    prisma = {
      $transaction: jest.fn((callback) => callback(tx)),
      restaurant: {
        findUnique: jest.fn().mockResolvedValue({ id: restaurantId }),
      },
      restaurantMember: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
    };

    service = new RestaurantMembershipsService(prisma as PrismaService);
  });

  describe('withPermission', () => {
    it('executes the protected operation after successful authorization', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeOwnerMembership);
      const operation = jest.fn().mockResolvedValue({ updated: true });

      await expect(
        service.withPermission(
          owner,
          restaurantId,
          RestaurantPermission.MANAGE_MENU,
          operation,
        ),
      ).resolves.toEqual({ updated: true });

      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('does not execute the protected operation when permission is denied', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeManagerMembership);
      const operation = jest.fn().mockResolvedValue(undefined);

      await expect(
        service.withPermission(
          manager,
          restaurantId,
          RestaurantPermission.MANAGE_MENU,
          operation,
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(operation).not.toHaveBeenCalled();
    });

    it('allows a platform administrator without a restaurant membership', async () => {
      await expect(
        service.withPermission(
          admin,
          restaurantId,
          RestaurantPermission.MANAGE_MENU,
          async () => undefined,
        ),
      ).resolves.toBeUndefined();

      expect(tx.restaurantMember.findUnique).not.toHaveBeenCalled();
    });

    it('allows an active owner all restaurant permissions', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeOwnerMembership);

      await expect(
        service.withPermission(
          owner,
          restaurantId,
          RestaurantPermission.MANAGE_MENU,
          async () => undefined,
        ),
      ).resolves.toBeUndefined();
    });

    it('allows an active member with the requested permission', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue({
        ...activeManagerMembership,
        permissions: [RestaurantPermission.MANAGE_MENU],
      });

      await expect(
        service.withPermission(
          manager,
          restaurantId,
          RestaurantPermission.MANAGE_MENU,
          async () => undefined,
        ),
      ).resolves.toBeUndefined();
    });

    it('rejects a member without the requested permission', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeManagerMembership);

      await expect(
        service.withPermission(
          manager,
          restaurantId,
          RestaurantPermission.MANAGE_MENU,
          async () => undefined,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it.each([RestaurantMemberStatus.PENDING, RestaurantMemberStatus.SUSPENDED])(
      'rejects a membership with status %s',
      async (status) => {
        tx.restaurantMember.findUnique.mockResolvedValue({
          ...activeOwnerMembership,
          status,
        });

        await expect(
          service.withPermission(
            owner,
            restaurantId,
            RestaurantPermission.MANAGE_MENU,
            async () => undefined,
          ),
        ).rejects.toThrow(ForbiddenException);
      },
    );

    it('returns not found when the restaurant does not exist', async () => {
      tx.$queryRaw.mockResolvedValue([]);

      await expect(
        service.withPermission(
          owner,
          restaurantId,
          RestaurantPermission.MANAGE_MENU,
          async () => undefined,
        ),
      ).rejects.toThrow(NotFoundException);

      expect(tx.restaurantMember.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('assignOwner', () => {
    it('creates an active owner without changing the global user role', async () => {
      tx.user.findUnique.mockResolvedValue({ id: 'new-owner' });
      tx.restaurantMember.findFirst.mockResolvedValue(null);
      tx.restaurantMember.findUnique.mockResolvedValue(null);
      tx.restaurantMember.create.mockResolvedValue({
        id: 'membership-1',
        userId: 'new-owner',
        restaurantId,
        role: RestaurantMemberRole.OWNER,
        status: RestaurantMemberStatus.ACTIVE,
        permissions: [],
      });

      const result = await service.assignOwner(restaurantId, 'new-owner');

      expect(result.role).toBe(RestaurantMemberRole.OWNER);
      expect(result.status).toBe(RestaurantMemberStatus.ACTIVE);
      expect(tx.restaurantMember.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'new-owner',
            restaurantId,
            role: RestaurantMemberRole.OWNER,
            status: RestaurantMemberStatus.ACTIVE,
            permissions: [],
          }),
        }),
      );
      expect(tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
        tx.restaurantMember.create.mock.invocationCallOrder[0],
      );
    });

    it('rejects assignment when the restaurant does not exist', async () => {
      tx.$queryRaw.mockResolvedValue([]);

      await expect(
        service.assignOwner(restaurantId, 'new-owner'),
      ).rejects.toThrow(NotFoundException);

      expect(tx.user.findUnique).not.toHaveBeenCalled();
    });

    it('rejects assignment when an existing owner is suspended', async () => {
      tx.user.findUnique.mockResolvedValue({ id: 'new-owner' });
      tx.restaurantMember.findFirst.mockResolvedValue({
        id: 'suspended-owner',
        role: RestaurantMemberRole.OWNER,
        status: RestaurantMemberStatus.SUSPENDED,
      });

      await expect(
        service.assignOwner(restaurantId, 'new-owner'),
      ).rejects.toThrow(ConflictException);

      expect(tx.restaurantMember.create).not.toHaveBeenCalled();
    });

    it('rejects assignment when the user already has a membership', async () => {
      tx.user.findUnique.mockResolvedValue({ id: 'existing-user' });
      tx.restaurantMember.findFirst.mockResolvedValue(null);
      tx.restaurantMember.findUnique.mockResolvedValue({
        id: 'existing-membership',
      });

      await expect(
        service.assignOwner(restaurantId, 'existing-user'),
      ).rejects.toThrow(ConflictException);

      expect(tx.restaurantMember.create).not.toHaveBeenCalled();
    });

    it('rejects assignment when an owner already exists', async () => {
      tx.user.findUnique.mockResolvedValue({ id: 'new-owner' });
      tx.restaurantMember.findFirst.mockResolvedValue({
        id: 'existing-owner',
      });

      await expect(
        service.assignOwner(restaurantId, 'new-owner'),
      ).rejects.toThrow(ConflictException);

      expect(tx.restaurantMember.create).not.toHaveBeenCalled();
    });
  });

  describe('listMembers', () => {
    it('allows an active owner to list restaurant members', async () => {
      prisma.restaurantMember.findUnique.mockResolvedValue(
        activeOwnerMembership,
      );
      prisma.restaurantMember.findMany.mockResolvedValue([]);

      await expect(service.listMembers(restaurantId, owner)).resolves.toEqual(
        [],
      );

      expect(prisma.restaurantMember.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { restaurantId },
        }),
      );
    });

    it('allows a manager with MANAGE_STAFF to list members', async () => {
      prisma.restaurantMember.findUnique.mockResolvedValue(
        activeManagerMembership,
      );
      prisma.restaurantMember.findMany.mockResolvedValue([]);

      await expect(service.listMembers(restaurantId, manager)).resolves.toEqual(
        [],
      );
    });

    it('rejects a staff member attempting to list members', async () => {
      prisma.restaurantMember.findUnique.mockResolvedValue({
        ...activeManagerMembership,
        role: RestaurantMemberRole.STAFF,
      });

      await expect(service.listMembers(restaurantId, manager)).rejects.toThrow(
        ForbiddenException,
      );

      expect(prisma.restaurantMember.findMany).not.toHaveBeenCalled();
    });

    it('rejects a pending manager from listing members', async () => {
      prisma.restaurantMember.findUnique.mockResolvedValue({
        ...activeManagerMembership,
        status: RestaurantMemberStatus.PENDING,
      });

      await expect(service.listMembers(restaurantId, manager)).rejects.toThrow(
        ForbiddenException,
      );

      expect(prisma.restaurantMember.findMany).not.toHaveBeenCalled();
    });

    it('rejects a suspended manager from listing members', async () => {
      prisma.restaurantMember.findUnique.mockResolvedValue({
        ...activeManagerMembership,
        status: RestaurantMemberStatus.SUSPENDED,
      });

      await expect(service.listMembers(restaurantId, manager)).rejects.toThrow(
        ForbiddenException,
      );

      expect(prisma.restaurantMember.findMany).not.toHaveBeenCalled();
    });

    it('rejects a manager without MANAGE_STAFF from listing members', async () => {
      prisma.restaurantMember.findUnique.mockResolvedValue({
        ...activeManagerMembership,
        permissions: [],
      });

      await expect(service.listMembers(restaurantId, manager)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('allows a platform admin to list members without a membership', async () => {
      prisma.restaurantMember.findMany.mockResolvedValue([]);

      await expect(service.listMembers(restaurantId, admin)).resolves.toEqual(
        [],
      );

      expect(prisma.restaurantMember.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('createMember', () => {
    it('allows an owner to create an active staff membership', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeOwnerMembership);
      tx.user.findUnique.mockResolvedValue({ id: 'staff-1' });
      tx.restaurantMember.findUnique
        .mockResolvedValueOnce(activeOwnerMembership)
        .mockResolvedValueOnce(null);
      tx.restaurantMember.create.mockResolvedValue({
        id: 'membership-staff',
        userId: 'staff-1',
        restaurantId,
        role: RestaurantMemberRole.STAFF,
        status: RestaurantMemberStatus.ACTIVE,
        permissions: [],
      });

      const result = await service.createMember(
        restaurantId,
        {
          userId: 'staff-1',
          role: RestaurantMemberRole.STAFF,
          permissions: [],
        },
        owner,
      );

      expect(result.role).toBe(RestaurantMemberRole.STAFF);
      expect(tx.restaurantMember.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'staff-1',
            status: RestaurantMemberStatus.ACTIVE,
          }),
        }),
      );
    });

    it('allows a manager to create staff but not another manager', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeManagerMembership);

      await expect(
        service.createMember(
          restaurantId,
          {
            userId: 'new-user',
            role: RestaurantMemberRole.MANAGER,
            permissions: [],
          },
          manager,
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.restaurantMember.create).not.toHaveBeenCalled();
    });

    it('prevents a manager from granting permissions they do not possess', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeManagerMembership);

      await expect(
        service.createMember(
          restaurantId,
          {
            userId: 'new-user',
            role: RestaurantMemberRole.STAFF,
            permissions: [RestaurantPermission.VIEW_ANALYTICS],
          },
          manager,
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.restaurantMember.create).not.toHaveBeenCalled();
    });

    it('rejects a suspended owner from creating members', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue({
        ...activeOwnerMembership,
        status: RestaurantMemberStatus.SUSPENDED,
      });

      await expect(
        service.createMember(
          restaurantId,
          {
            userId: 'staff-1',
            role: RestaurantMemberRole.STAFF,
            permissions: [],
          },
          owner,
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.restaurantMember.create).not.toHaveBeenCalled();
    });

    it('rejects a pending manager from creating members', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue({
        ...activeManagerMembership,
        status: RestaurantMemberStatus.PENDING,
      });

      await expect(
        service.createMember(
          restaurantId,
          {
            userId: 'staff-1',
            role: RestaurantMemberRole.STAFF,
            permissions: [],
          },
          manager,
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.restaurantMember.create).not.toHaveBeenCalled();
    });

    it('rejects duplicate user memberships', async () => {
      tx.restaurantMember.findUnique
        .mockResolvedValueOnce(activeOwnerMembership)
        .mockResolvedValueOnce({ id: 'existing-membership' });

      tx.user.findUnique.mockResolvedValue({ id: 'staff-1' });

      await expect(
        service.createMember(
          restaurantId,
          {
            userId: 'staff-1',
            role: RestaurantMemberRole.STAFF,
            permissions: [],
          },
          owner,
        ),
      ).rejects.toThrow(ConflictException);

      expect(tx.restaurantMember.create).not.toHaveBeenCalled();
    });

    it('prevents STAFF from receiving MANAGE_STAFF', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeOwnerMembership);

      await expect(
        service.createMember(
          restaurantId,
          {
            userId: 'new-user',
            role: RestaurantMemberRole.STAFF,
            permissions: [RestaurantPermission.MANAGE_STAFF],
          },
          owner,
        ),
      ).rejects.toThrow(BadRequestException);

      expect(tx.restaurantMember.create).not.toHaveBeenCalled();
    });
  });

  describe('updateMember', () => {
    it('rejects an empty update', async () => {
      await expect(
        service.updateMember(restaurantId, 'membership-staff', {}, owner),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('prevents an owner membership from being modified', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeOwnerMembership);
      tx.restaurantMember.findFirst.mockResolvedValue(activeOwnerMembership);

      await expect(
        service.updateMember(
          restaurantId,
          activeOwnerMembership.id,
          { status: RestaurantMemberStatus.SUSPENDED },
          owner,
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.restaurantMember.update).not.toHaveBeenCalled();
    });

    it('rejects a pending manager from updating members', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue({
        ...activeManagerMembership,
        status: RestaurantMemberStatus.PENDING,
      });

      await expect(
        service.updateMember(
          restaurantId,
          'staff-membership',
          { status: RestaurantMemberStatus.SUSPENDED },
          manager,
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.restaurantMember.update).not.toHaveBeenCalled();
    });

    it('prevents an owner from modifying their own membership', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeOwnerMembership);
      tx.restaurantMember.findFirst.mockResolvedValue({
        ...activeOwnerMembership,
        role: RestaurantMemberRole.STAFF,
      });

      await expect(
        service.updateMember(
          restaurantId,
          activeOwnerMembership.id,
          { status: RestaurantMemberStatus.SUSPENDED },
          owner,
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.restaurantMember.update).not.toHaveBeenCalled();
    });

    it('prevents a manager from modifying their own membership', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeManagerMembership);
      tx.restaurantMember.findFirst.mockResolvedValue({
        ...activeManagerMembership,
        role: RestaurantMemberRole.STAFF,
      });

      await expect(
        service.updateMember(
          restaurantId,
          activeManagerMembership.id,
          { status: RestaurantMemberStatus.SUSPENDED },
          manager,
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.restaurantMember.update).not.toHaveBeenCalled();
    });

    it('prevents a manager from granting permissions they do not possess on update', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeManagerMembership);
      tx.restaurantMember.findFirst.mockResolvedValue({
        id: 'staff-membership',
        userId: 'staff-1',
        restaurantId,
        role: RestaurantMemberRole.STAFF,
        status: RestaurantMemberStatus.ACTIVE,
        permissions: [],
      });

      await expect(
        service.updateMember(
          restaurantId,
          'staff-membership',
          { permissions: [RestaurantPermission.VIEW_ANALYTICS] },
          manager,
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.restaurantMember.update).not.toHaveBeenCalled();
    });

    it('returns not found when the member belongs to another restaurant', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeOwnerMembership);
      tx.restaurantMember.findFirst.mockResolvedValue(null);

      await expect(
        service.updateMember(
          restaurantId,
          'foreign-membership',
          { status: RestaurantMemberStatus.SUSPENDED },
          owner,
        ),
      ).rejects.toThrow(NotFoundException);

      expect(tx.restaurantMember.update).not.toHaveBeenCalled();
    });

    it('prevents a manager from promoting staff to manager', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeManagerMembership);
      tx.restaurantMember.findFirst.mockResolvedValue({
        id: 'staff-membership',
        userId: 'staff-1',
        restaurantId,
        role: RestaurantMemberRole.STAFF,
        status: RestaurantMemberStatus.ACTIVE,
        permissions: [],
      });

      await expect(
        service.updateMember(
          restaurantId,
          'staff-membership',
          { role: RestaurantMemberRole.MANAGER },
          manager,
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.restaurantMember.update).not.toHaveBeenCalled();
    });
  });

  describe('removeMember', () => {
    it('allows an owner to remove a staff membership within the restaurant', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeOwnerMembership);
      tx.restaurantMember.findFirst.mockResolvedValue({
        id: 'staff-membership',
        userId: 'staff-1',
        restaurantId,
        role: RestaurantMemberRole.STAFF,
        status: RestaurantMemberStatus.ACTIVE,
        permissions: [],
      });
      tx.restaurantMember.delete.mockResolvedValue({
        id: 'staff-membership',
      });

      await expect(
        service.removeMember(restaurantId, 'staff-membership', owner),
      ).resolves.toEqual({ id: 'staff-membership' });

      expect(tx.restaurantMember.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'staff-membership',
          restaurantId,
        },
      });
      expect(tx.restaurantMember.delete).toHaveBeenCalledWith({
        where: { id: 'staff-membership' },
      });
    });

    it('prevents an owner from removing their own membership', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeOwnerMembership);
      tx.restaurantMember.findFirst.mockResolvedValue({
        ...activeOwnerMembership,
        role: RestaurantMemberRole.STAFF,
      });

      await expect(
        service.removeMember(restaurantId, activeOwnerMembership.id, owner),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.restaurantMember.delete).not.toHaveBeenCalled();
    });

    it('prevents a manager from removing their own membership', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeManagerMembership);
      tx.restaurantMember.findFirst.mockResolvedValue({
        ...activeManagerMembership,
        role: RestaurantMemberRole.STAFF,
      });

      await expect(
        service.removeMember(restaurantId, activeManagerMembership.id, manager),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.restaurantMember.delete).not.toHaveBeenCalled();
    });

    it('returns not found when the member belongs to another restaurant', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeOwnerMembership);
      tx.restaurantMember.findFirst.mockResolvedValue(null);

      await expect(
        service.removeMember(restaurantId, 'foreign-membership', owner),
      ).rejects.toThrow(NotFoundException);

      expect(tx.restaurantMember.delete).not.toHaveBeenCalled();
    });

    it('prevents a manager from removing another manager', async () => {
      tx.restaurantMember.findUnique.mockResolvedValue(activeManagerMembership);
      tx.restaurantMember.findFirst.mockResolvedValue({
        id: 'other-manager-membership',
        userId: 'other-manager',
        restaurantId,
        role: RestaurantMemberRole.MANAGER,
        status: RestaurantMemberStatus.ACTIVE,
        permissions: [RestaurantPermission.MANAGE_STAFF],
      });

      await expect(
        service.removeMember(restaurantId, 'other-manager-membership', manager),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.restaurantMember.delete).not.toHaveBeenCalled();
    });
  });
});
