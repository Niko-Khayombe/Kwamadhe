import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly keyPrefix = 'kwamadhe:';
  public readonly client: Redis;

  constructor(private readonly configService: ConfigService) {
    const rawUrl = this.configService.get<string>('REDIS_URL');
    if (!rawUrl?.trim()) {
      throw new Error('Missing required environment variable: REDIS_URL');
    }

    // Vercel environment values are sometimes pasted with surrounding quotes.
    // Remove those (and an encoded trailing quote) without ever logging the URL.
    const url = rawUrl
      .trim()
      .replace(/^['"]|['"]$/g, '')
      .replace(/%22$/i, '');
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      throw new Error('REDIS_URL must be a valid redis:// or rediss:// URL');
    }
    if (
      !['redis:', 'rediss:'].includes(parsedUrl.protocol) ||
      !parsedUrl.hostname
    ) {
      throw new Error('REDIS_URL must be a valid redis:// or rediss:// URL');
    }

    this.client = new Redis(url, {
      connectTimeout: 5_000,
      maxRetriesPerRequest: 1,
      retryStrategy: (times) => Math.min(times * 250, 2_000),
    });
    this.client.on('error', (err) => {
      const code =
        'code' in err && typeof err.code === 'string' ? err.code : 'UNKNOWN';
      // Do not log err.message: ioredis can include the full credential-bearing URL.
      this.logger.error(
        `Redis connection error (${code}); check REDIS_URL and Redis availability.`,
      );
    });
  }

  private namespacedKey(key: string): string {
    return `${this.keyPrefix}${key}`;
  }

  async ping(): Promise<string> {
    return this.client.ping();
  }

  async get(key: string): Promise<string | null> {
    return this.client.get(this.namespacedKey(key));
  }

  /** Best-effort cache read. Critical auth operations must continue using get(). */
  async getCache(key: string): Promise<string | null> {
    try {
      return await this.get(key);
    } catch {
      this.logger.warn(
        'Redis cache read unavailable; continuing without cache.',
      );
      return null;
    }
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    const namespacedKey = this.namespacedKey(key);

    if (ttlSeconds) {
      await this.client.set(namespacedKey, value, 'EX', ttlSeconds);
    } else {
      await this.client.set(namespacedKey, value);
    }
  }

  /** Best-effort cache write. Critical auth operations must continue using set(). */
  async setCache(
    key: string,
    value: string,
    ttlSeconds?: number,
  ): Promise<void> {
    try {
      await this.set(key, value, ttlSeconds);
    } catch {
      this.logger.warn(
        'Redis cache write unavailable; continuing without cache.',
      );
    }
  }

  async del(key: string): Promise<void> {
    await this.client.del(this.namespacedKey(key));
  }

  /** Best-effort cache invalidation. Expiring cache entries bound stale data. */
  async delCache(key: string): Promise<void> {
    try {
      await this.del(key);
    } catch {
      this.logger.warn(
        'Redis cache invalidation unavailable; cached data will expire by TTL.',
      );
    }
  }

  /**
   * Atomically claims an idempotency key. Returns true if this is the first
   * time the key has been seen (caller should proceed), false if it's a
   * duplicate request (caller should return the cached/previous result).
   */
  async claimIdempotencyKey(
    key: string,
    ttlSeconds = 86_400,
  ): Promise<boolean> {
    const result = await this.client.set(
      this.namespacedKey(`idempotency:${key}`),
      '1',
      'EX',
      ttlSeconds,
      'NX',
    );
    return result === 'OK';
  }

  onModuleDestroy() {
    this.client.disconnect();
  }
}
