import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import configuration from './core/config/configuration';

// Permitir serialización limpia de campos BigInt (e.g. correlativos) en JSON
(BigInt.prototype as any).toJSON = function () {
  return Number(this);
};

process.on('unhandledRejection', (reason, promise) => {
  console.error(
    '[Process] Unhandled Rejection at:',
    promise,
    'reason:',
    reason,
  );
});
process.on('uncaughtException', (err) => {
  console.error('[Process] Uncaught Exception:', err);
});

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = configuration();

  app.setGlobalPrefix('v1');
  const localhostDevOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean | string) => void,
    ) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      if (config.corsOrigins.includes(origin)) {
        callback(null, origin);
        return;
      }
      if (config.nodeEnv === 'development' && localhostDevOrigin.test(origin)) {
        callback(null, origin);
        return;
      }
      callback(new Error(`CORS blocked: ${origin}`), false);
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  const swagger = new DocumentBuilder()
    .setTitle('Facturación electrónica API (MH El Salvador)')
    .setDescription(
      'API Core para emisión, control de correlativos, catálogos MH y transmisión de DTE',
    )
    .setVersion('0.2.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Ingresa el token JWT obtenido en /v1/auth/login',
        in: 'header',
      },
      'bearer',
    )
    .build();

  const document = SwaggerModule.createDocument(app, swagger);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(config.port);
  console.log(`API en http://localhost:${config.port}`);
  console.log(`Swagger en http://localhost:${config.port}/api/docs`);
  console.log(`Health en http://localhost:${config.port}/v1/health`);
}

bootstrap();
