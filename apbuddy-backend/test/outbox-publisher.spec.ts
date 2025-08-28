import { publishPendingEvents } from '@/outbox-publisher';
import { PrismaService } from '@/prisma/prisma.service';
import { PubSub } from '@google-cloud/pubsub';
import { Logger } from '@nestjs/common';

describe('OutboxPublisher', () => {
  it('publishes and updates pending rows', async () => {
    const rows = [
      { id: 1, aggregate: 'Vendor', eventType: 'created', payload: {}, publishedAt: null },
      { id: 2, aggregate: 'Vendor', eventType: 'updated', payload: {}, publishedAt: null },
    ];

    const prisma = {
      outbox: {
        findMany: jest.fn().mockResolvedValue(rows),
        update: jest.fn().mockResolvedValue(undefined),
      },
    } as unknown as PrismaService;

    const publishMessage = jest.fn().mockResolvedValue(undefined);
    const pubsub = {
      topic: jest.fn().mockReturnValue({ publishMessage }),
    } as unknown as PubSub;

    const logger = new Logger('test');
    jest.spyOn(logger, 'log').mockImplementation(() => {});

    await publishPendingEvents(prisma, pubsub, 'topic', logger);

    expect(prisma.outbox.findMany).toHaveBeenCalledWith({
      where: { publishedAt: null },
      take: 100,
    });
    expect(publishMessage).toHaveBeenCalledTimes(2);
    expect(publishMessage).toHaveBeenCalledWith({ json: rows[0] });
    expect(publishMessage).toHaveBeenCalledWith({ json: rows[1] });
    expect(prisma.outbox.update).toHaveBeenCalledTimes(2);
    expect(prisma.outbox.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { publishedAt: expect.any(Date) },
    });
    expect(prisma.outbox.update).toHaveBeenCalledWith({
      where: { id: 2 },
      data: { publishedAt: expect.any(Date) },
    });
  });
});
