import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import { SftpProvisioningService } from '../src/sftp/sftp-provisioning.service';
import * as companyAccess from '../src/common/utils/company-access.util';

describe('Vendors E2E', () => {
  let app: INestApplication;
  beforeAll(async () => {
    jest.spyOn(companyAccess, 'checkCompanyAccess').mockResolvedValue(undefined);
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(SftpProvisioningService)
      .useValue({})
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

  it('/vendors (GET) should return an array', async () => {
    const res = await request(app.getHttpServer())
      .get('/vendors')
      .query({ companyId: 1 })
      .expect(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('/vendors/9999 (GET) should 404 for missing vendor', async () => {
    await request(app.getHttpServer()).get('/vendors/9999').expect(404);
  });
});
