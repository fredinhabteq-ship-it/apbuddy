import { PrismaService } from '@/prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { UserRole } from '@/generated/prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from "node:crypto";

async function main() {
  const config = new ConfigService();
  const prisma = new PrismaService(config);
  const rand = crypto.randomBytes(20).toString('hex');
  const passwordHash = await bcrypt.hash(rand, 10);
  const user = await prisma.user.upsert({
    where: { email: 'system@apbuddy' },
    update: {},
    create: {
      email: 'system@apbuddy',
      name: 'System Operator',
      passwordHash,
      companies: {
        create: { companyId: 1, role: UserRole.SystemOperator },
      },
    },
  });
  console.log('System operator ID:', user.id);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
