import { UnauthorizedException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtStrategy } from './jwt.strategy';
import type { ConfigService } from '@nestjs/config';
import type { UsersService } from '../users/users.service';
import type { RedisService } from '../redis/redis.service';

describe('JwtStrategy', () => {
  const usersService = {
    findById: jest.fn(),
  };

  const redisService = {
    get: jest.fn(),
  };

  const configService = {
    getOrThrow: jest.fn().mockReturnValue('test-jwt-secret'),
  };

  let strategy: JwtStrategy;

  beforeEach(() => {
    jest.resetAllMocks();
    configService.getOrThrow.mockReturnValue('test-jwt-secret');

    strategy = new JwtStrategy(
      configService as unknown as ConfigService,
      usersService as unknown as UsersService,
      redisService as unknown as RedisService,
    );
  });

  const request = (token = 'valid-token') =>
    ({
      headers: {
        authorization: `Bearer ${token}`,
      },
    }) as any;

  it('uses the current database role instead of the role in the JWT payload', async () => {
    redisService.get.mockResolvedValue(null);
    usersService.findById.mockResolvedValue({
      id: 'user-1',
      email: 'user@example.com',
      role: UserRole.ADMIN,
    });

    const result = await strategy.validate(request(), {
      sub: 'user-1',
      email: 'user@example.com',
      role: UserRole.CUSTOMER,
    });

    expect(result).toEqual({
      id: 'user-1',
      email: 'user@example.com',
      role: UserRole.ADMIN,
    });
    expect(redisService.get).toHaveBeenCalledWith('blacklist:valid-token');
    expect(usersService.findById).toHaveBeenCalledWith('user-1');
  });

  it('rejects a blacklisted token before loading the user', async () => {
    redisService.get.mockResolvedValue('blacklisted');

    await expect(
      strategy.validate(request('revoked-token'), {
        sub: 'user-1',
        email: 'user@example.com',
        role: UserRole.CUSTOMER,
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(usersService.findById).not.toHaveBeenCalled();
  });

  it('rejects a token when its user no longer exists', async () => {
    redisService.get.mockResolvedValue(null);
    usersService.findById.mockResolvedValue(null);

    await expect(
      strategy.validate(request(), {
        sub: 'deleted-user',
        email: 'deleted@example.com',
        role: UserRole.CUSTOMER,
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects a token when loading the user fails', async () => {
    redisService.get.mockResolvedValue(null);
    usersService.findById.mockRejectedValue(new Error('Database unavailable'));

    await expect(
      strategy.validate(request(), {
        sub: 'user-1',
        email: 'user@example.com',
        role: UserRole.CUSTOMER,
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
