import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import { RedisService } from '../redis/redis.service';

describe('AuthService', () => {
  let service: AuthService;
  let usersService: { findByEmail: jest.Mock; create: jest.Mock };
  let jwtService: { sign: jest.Mock; decode: jest.Mock };
  let redisService: { set: jest.Mock };

  beforeEach(async () => {
    usersService = { findByEmail: jest.fn(), create: jest.fn() };
    jwtService = { sign: jest.fn().mockReturnValue('signed-token'), decode: jest.fn() };
    redisService = { set: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: JwtService, useValue: jwtService },
        { provide: RedisService, useValue: redisService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('rejects login for a nonexistent email without revealing that specifically', async () => {
    usersService.findByEmail.mockResolvedValue(null);
    await expect(service.login({ email: 'nobody@example.com', password: 'whatever' })).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects login for an incorrect password', async () => {
    const passwordHash = await bcrypt.hash('correct-password', 4);
    usersService.findByEmail.mockResolvedValue({
      id: 'user-1',
      email: 'user@example.com',
      role: 'CUSTOMER',
      passwordHash,
    });

    await expect(service.login({ email: 'user@example.com', password: 'wrong-password' })).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('signs a token and never leaks the password hash on successful login', async () => {
    const passwordHash = await bcrypt.hash('correct-password', 4);
    usersService.findByEmail.mockResolvedValue({
      id: 'user-1',
      email: 'user@example.com',
      role: 'CUSTOMER',
      passwordHash,
    });

    const result = await service.login({ email: 'user@example.com', password: 'correct-password' });

    expect(result.accessToken).toBe('signed-token');
    expect(result.user).not.toHaveProperty('passwordHash');
    expect(jwtService.sign).toHaveBeenCalledWith(
      expect.objectContaining({ sub: 'user-1', email: 'user@example.com', role: 'CUSTOMER' }),
    );
  });

  it('never stores the plaintext password when registering', async () => {
    usersService.create.mockImplementation(({ passwordHash }) => ({
      id: 'user-2',
      email: 'new@example.com',
      role: 'CUSTOMER',
      passwordHash,
    }));

    await service.register({
      firstName: 'Test',
      lastName: 'User',
      email: 'new@example.com',
      phone: '+254712345678',
      password: 'plaintext-password',
    });

    const createArg = usersService.create.mock.calls[0][0];
    expect(createArg.passwordHash).not.toBe('plaintext-password');
    expect(await bcrypt.compare('plaintext-password', createArg.passwordHash)).toBe(true);
  });
});
