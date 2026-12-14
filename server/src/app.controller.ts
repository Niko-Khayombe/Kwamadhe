import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { AppService } from './app.service';
import { Public } from './common/decorators/public.decorator';
import { PrismaService } from './prisma/prisma.service';
import { RedisService } from './redis/redis.service';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  // Used by hosting platforms (Render/Railway) for deploy health checks.
  @Public()
  @Get('health')
  async getHealth() {
    const [databaseResult, redisResult] = await Promise.allSettled([
      this.prisma.$queryRaw`SELECT 1`,
      this.redis.ping(),
    ]);
    const checks = {
      database: databaseResult.status === 'fulfilled' ? 'ok' : 'error',
      redis:
        redisResult.status === 'fulfilled' && redisResult.value === 'PONG'
          ? 'ok'
          : 'error',
    };

    if (checks.database !== 'ok' || checks.redis !== 'ok') {
      throw new ServiceUnavailableException({
        status: 'error',
        timestamp: new Date().toISOString(),
        checks,
      });
    }

    return { status: 'ok', timestamp: new Date().toISOString(), checks };
  }
}
