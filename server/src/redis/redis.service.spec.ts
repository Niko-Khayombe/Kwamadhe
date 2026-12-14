import { ConfigService } from '@nestjs/config';
import { RedisService } from './redis.service';

jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => ({
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    on: jest.fn(),
    disconnect: jest.fn(),
  }));
});

describe('RedisService', () => {
  let service: RedisService;
  let client: {
    get: jest.Mock;
    set: jest.Mock;
    del: jest.Mock;
    on: jest.Mock;
    disconnect: jest.Mock;
  };

  const configService = {
    get: jest.fn().mockReturnValue('rediss://example.test:6379'),
  } as unknown as ConfigService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new RedisService(configService);
    client = service.client as unknown as typeof client;
  });

  it('requires REDIS_URL', () => {
    const missingConfig = {
      get: jest.fn().mockReturnValue(undefined),
    } as unknown as ConfigService;

    expect(() => new RedisService(missingConfig)).toThrow(
      'Missing required environment variable: REDIS_URL',
    );
  });

  it('prefixes keys when reading', async () => {
    client.get.mockResolvedValue('cached');

    await expect(service.get('restaurant:123')).resolves.toBe('cached');
    expect(client.get).toHaveBeenCalledWith('kwamadhe:restaurant:123');
  });

  it('prefixes keys when writing without a TTL', async () => {
    await service.set('restaurant:123', 'cached');

    expect(client.set).toHaveBeenCalledWith(
      'kwamadhe:restaurant:123',
      'cached',
    );
  });

  it('prefixes keys and preserves TTL when writing', async () => {
    await service.set('blacklist:token', '1', 300);

    expect(client.set).toHaveBeenCalledWith(
      'kwamadhe:blacklist:token',
      '1',
      'EX',
      300,
    );
  });

  it('prefixes keys when deleting', async () => {
    await service.del('restaurant:123');

    expect(client.del).toHaveBeenCalledWith('kwamadhe:restaurant:123');
  });

  it('falls back to a cache miss when Redis cache reads fail', async () => {
    client.get.mockRejectedValue(new Error('Redis unavailable'));

    await expect(service.getCache('restaurants:list:1:20')).resolves.toBeNull();
  });

  it('does not fail the request when a best-effort cache write fails', async () => {
    client.set.mockRejectedValue(new Error('Redis unavailable'));

    await expect(
      service.setCache('restaurants:list:1:20', '{}', 60),
    ).resolves.toBeUndefined();
  });

  it('does not fail the request when best-effort cache invalidation fails', async () => {
    client.del.mockRejectedValue(new Error('Redis unavailable'));

    await expect(service.delCache('restaurant:123')).resolves.toBeUndefined();
  });

  it('atomically claims a namespaced idempotency key', async () => {
    client.set.mockResolvedValue('OK');

    await expect(service.claimIdempotencyKey('request-123', 600)).resolves.toBe(
      true,
    );

    expect(client.set).toHaveBeenCalledWith(
      'kwamadhe:idempotency:request-123',
      '1',
      'EX',
      600,
      'NX',
    );
  });

  it('returns false when an idempotency key already exists', async () => {
    client.set.mockResolvedValue(null);

    await expect(service.claimIdempotencyKey('request-123')).resolves.toBe(
      false,
    );
  });

  it('disconnects the Redis client during module destruction', () => {
    service.onModuleDestroy();

    expect(client.disconnect).toHaveBeenCalledTimes(1);
  });
});
