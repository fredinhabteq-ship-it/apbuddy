import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe, INestApplication, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import * as promClient from 'prom-client';
import cookieParser from 'cookie-parser';

const logger = new Logger('Bootstrap');

async function bootstrap() {
  logger.log('Bootstrap: Starting application bootstrap sequence');
  try {
    // Initialize OpenTelemetry for tracing
    try {
      const { NodeSDK } = require('@opentelemetry/sdk-node');
      const {
        NestInstrumentation,
      } = require('@opentelemetry/instrumentation-nestjs-core');
      const {
        HttpInstrumentation,
      } = require('@opentelemetry/instrumentation-http');
      const {
        ExpressInstrumentation,
      } = require('@opentelemetry/instrumentation-express');
      const sdk = new NodeSDK({
        instrumentations: [
          new NestInstrumentation(),
          new HttpInstrumentation(),
          new ExpressInstrumentation(),
        ],
      });
      await sdk.start();
      logger.log('Bootstrap: OpenTelemetry tracing initialized');
    } catch (err) {
      logger.error('Bootstrap: OpenTelemetry failed to start', err as Error);
    }

    logger.log('Bootstrap: Creating Nest application');

    const app: INestApplication = await NestFactory.create(AppModule);
    logger.log('Bootstrap: Nest application created successfully');

    app.use(cookieParser());
    logger.log('Bootstrap: Cookie parser middleware enabled');

    promClient.collectDefaultMetrics();
    app
      .getHttpAdapter()
      .getInstance()
      .get('/metrics', async (req: any, res: any) => {
        res.set('Content-Type', promClient.register.contentType);
        res.end(await promClient.register.metrics());
      });
    logger.log('Bootstrap: Prometheus metrics endpoint created');

    app.useGlobalPipes(new ValidationPipe());
    logger.log('Bootstrap: Global validation pipe enabled');

    const configService = app.get(ConfigService);
    logger.log('Bootstrap: ConfigService initialized');

    app.enableCors({
      origin: true,
      methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
      credentials: true,
      allowedHeaders: ['Authorization', 'Content-Type', 'Accept'],
      maxAge: 3600,
    });
    logger.log('Bootstrap: CORS enabled with reflected origin');

    const environment = configService.get<string>('NODE_ENV') || 'development';
    if (environment === 'development') {
      const swaggerConfig = new DocumentBuilder()
        .setTitle('AP Buddy API')
        .setDescription('API documentation')
        .setVersion('1.0')
        .addBearerAuth()
        .addServer('/')
        .build();
      const document = SwaggerModule.createDocument(app, swaggerConfig);
      SwaggerModule.setup('api', app, document);
      logger.log('Bootstrap: Swagger module initialized');
    } else {
      logger.log(
        'Bootstrap: Swagger module not initialized in non-development environment',
      );
    }

    const port = configService.get<number>('PORT') || 8080;
    logger.log(`Bootstrap: Application will listen on port ${port}`);

    await app.listen(port);
    logger.log('Bootstrap: Application started successfully');
  } catch (err) {
    logger.error('Bootstrap: Fatal error during startup', err as Error);
    process.exit(1);
  }
}
bootstrap();
