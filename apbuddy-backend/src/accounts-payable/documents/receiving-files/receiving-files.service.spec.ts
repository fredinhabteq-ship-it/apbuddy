import { ReceivingFilesService } from './receiving-files.service';
import { PrismaService } from '@/prisma/prisma.service';

class MockPrisma {
  receivingFile = {
    findMany: jest.fn(),
    findUnique: jest.fn(),
  };
}

describe('ReceivingFilesService', () => {
  let svc: ReceivingFilesService;
  let prisma: MockPrisma;

  beforeEach(() => {
    prisma = new MockPrisma();
    svc = new ReceivingFilesService(prisma as unknown as PrismaService);
  });

  it('list forwards company filter', async () => {
    prisma.receivingFile.findMany.mockResolvedValue([]);
    await svc.list(2);
    expect(prisma.receivingFile.findMany).toHaveBeenCalled();
    expect(prisma.receivingFile.findMany.mock.calls[0][0].where).toEqual({
      companyId: 2,
    });
  });

  it('get throws when missing', async () => {
    prisma.receivingFile.findUnique.mockResolvedValue(null);
    await expect(svc.get(3)).rejects.toThrow('Receiving file 3 not found');
  });
});
