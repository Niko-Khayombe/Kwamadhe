import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly keyPrefix = 'kwamadhe:';
  public readonly client: Redis;

  constructor(private readonly configService: ConfigService) {
    const url = this.configService.get<string>('REDIS_URL');
    if (!url) {
      throw new Error('Missing required environment variable: REDIS_URL');
    }
    this.client = new Redis(url);
    this.client.on('error', (err) =>
      this.logger.error(`Redis error: ${err.message}`),
    );
  }

  private namespacedKey(key: string): string {
    return `${this.keyPrefix}${key}`;
  }

  async get(key: string): Promise<string | null> {
    return this.client.get(this.namespacedKey(key));
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    const namespacedKey = this.namespacedKey(key);

    if (ttlSeconds) {
      await this.client.set(namespacedKey, value, 'EX', ttlSeconds);
    } else {
      await this.client.set(namespacedKey, value);
    }
  }

  async del(key: string): Promise<void> {
    await this.client.del(this.namespacedKey(key));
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

  async onModuleDestroy() {
    this.client.disconnect();
  }
}
