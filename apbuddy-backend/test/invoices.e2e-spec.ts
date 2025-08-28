import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import { SftpProvisioningService } from '../src/sftp/sftp-provisioning.service';

describe('Invoices E2E', () => {
  let app: INestApplication;
  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(SftpProvisioningService)
      .useValue({})
      // Override auth guard to allow all in tests
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('/invoices (GET) should return an array', async () => {
    const res = await request(app.getHttpServer()).get('/invoices').expect(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('/invoices/9999 (GET) should 404 for missing invoice', async () => {
    await request(app.getHttpServer()).get('/invoices/9999').expect(404);
  });

  it('/invoices/1/review (POST) should 404 when invoice not found', async () => {
    await request(app.getHttpServer())
      .post('/invoices/1/review')
      .send({
        invoiceNumber: '123',
        invoiceDate: new Date().toISOString(),
        lineItems: [{ description: 'Test', quantity: 1, unitPrice: 1 }],
      })
      .expect(404);
  });

  it('/invoices/1/approve (POST) should 404 when invoice not found', async () => {
    await request(app.getHttpServer()).post('/invoices/1/approve').expect(404);
  });
});
