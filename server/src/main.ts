import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger, RequestMethod } from '@nestjs/common';
import helmet from 'helmet';
import compression from 'compression';
import { AppModule } from './app.module';
import { DecimalInterceptor } from './common/interceptors/decimal.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const logger = new Logger('Bootstrap');

  const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';

  app.use(helmet());
  app.use(compression());

  app.enableCors({
    origin: frontendUrl,
    credentials: true,
  });

  // /health stays outside the /api prefix — that's the bare path most
  // hosting platforms (Render/Railway) expect for deploy health checks.
  app.setGlobalPrefix('api', { exclude: [{ path: 'health', method: RequestMethod.GET }] });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalInterceptors(new DecimalInterceptor());

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  logger.log(`KwaMadhe API listening on port ${port}`);
}
bootstrap();
