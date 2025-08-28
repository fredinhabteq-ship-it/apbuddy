import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { VendorInviteCleanupService } from '../src/vendors/vendor-invite-cleanup.service';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
  const svc = app.get(VendorInviteCleanupService);
  const result = await svc.deleteExpiredTokens();
  console.log(`Deleted ${result.count} expired vendor invite tokens`);
  await app.close();
}

bootstrap().catch((err) => {
  console.error(err);
  process.exit(1);
});
