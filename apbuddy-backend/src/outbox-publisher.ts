import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { PubSub } from '@google-cloud/pubsub';
import { ConfigService } from '@nestjs/config';

export async function publishPendingEvents(
  prisma: PrismaService,
  pubsub: PubSub,
  topicName: string,
  logger: Logger,
) {
  const rows = await prisma.outbox.findMany({
    where: { publishedAt: null },
    take: 100,
  });
  for (const row of rows) {
    try {
      await pubsub.topic(topicName).publishMessage({ json: row });
      await prisma.outbox.update({
        where: { id: row.id },
        data: { publishedAt: new Date() },
      });
      logger.log(`Published outbox id ${row.id}`);
    } catch (err) {
      logger.error(`Failed to publish outbox id ${row.id}`, err as Error);
    }
  }
}

async function bootstrap() {
  const { AppModule } = await import('./app.module');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
  const logger = new Logger('OutboxPublisher');
  const prisma = app.get(PrismaService);
  const config = app.get(ConfigService);
  const pubsub = new PubSub();

  const topicName = config.get('OUTBOX_PUBSUB_TOPIC');
  await publishPendingEvents(prisma, pubsub, topicName, logger);

  await app.close();
}

if (require.main === module) {
  bootstrap().catch((err) => {
    const logger = new Logger('OutboxPublisher');
    logger.error('Unhandled error', err as Error);
    process.exit(1);
  });
}
