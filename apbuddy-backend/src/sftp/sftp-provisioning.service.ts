// This service provisions SFTPGo users and manages their credentials
// using Google Cloud Secret Manager and Google Cloud Storage.
// It creates a new SFTPGo user with a generated password, stores the password
// in Secret Manager, and ensures the corresponding Storage bucket prefix exists.
// It also provides a method to remove the SFTPGo user and delete the
// associated secret and Storage prefix.
// The service uses the NestJS ConfigService to retrieve configuration values
// such as the SFTPGo URL, admin credentials, and the ERP bucket name.
// The SFTPGo API is used to create and delete users, and the Google Cloud
// Storage API is used to manage the Storage bucket prefixes.

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { lastValueFrom } from 'rxjs';
import { randomBytes } from 'crypto';
import { SecretManagerServiceClient } from '@google-cloud/secret-manager';
import { Storage } from '@google-cloud/storage';

@Injectable()
export class SftpProvisioningService {
  private readonly logger = new Logger(SftpProvisioningService.name);
  private readonly sm = new SecretManagerServiceClient();
  private readonly storage = new Storage();

  constructor(
    private readonly config: ConfigService,
    private readonly http: HttpService,
  ) {}

  // Provision SFTPGo user
  // 1. generate & store password securely
  // 2. ensure Storage prefix exists
  // 3. create SFTPGo user
  //    - home_dir: gs://erp-drops/{companyId}
  //    - permissions: list, upload, delete
  async provision(companyId: number) {
    if (!companyId) throw new Error('companyId not set');
    const bucket = this.config.get<string>('ERP_BUCKET'); // gs://erp-drops
    if (!bucket) throw new Error('ERP_BUCKET not set');
    const baseUrl = this.config.get<string>('SFTPGO_URL'); // http://sftp.internal:8080
    if (!baseUrl) throw new Error('SFTPGO_URL not set');

    const adminUser = this.config.get<string>('SFTPGO_ADMIN_USER');
    const adminPass = this.config.get<string>('SFTPGO_ADMIN_PASSWORD');
    if (!adminUser) throw new Error('SFTPGO_ADMIN_USER not set');
    if (!adminPass) throw new Error('SFTPGO_ADMIN_PASSWORD not set');
    const basicAuth = Buffer.from(`${adminUser}:${adminPass}`).toString(
      'base64',
    );
    const tokenRes$ = this.http.get(`${baseUrl}/api/v2/token`, {
      headers: { Authorization: `Basic ${basicAuth}` },
    });
    const tokenRes = await lastValueFrom(tokenRes$);
    const adminToken = tokenRes.data.access_token;
    if (!adminToken) throw new Error('Failed to retrieve SFTPGo token');

    // 1. generate & store password securely
    const password = randomBytes(18).toString('base64url');
    const secretParent = `projects/${this.config.get('GCP_PROJECT')}`;
    const secretId = `sftp-${companyId}`;
    const [secret] = await this.sm
      .createSecret({
        parent: secretParent,
        secretId,
        secret: { replication: { automatic: {} } },
      })
      .catch((err) => {
        if (err.code !== 6) throw err; // “already exists” → reuse
        return this.sm.getSecret({
          name: `${secretParent}/secrets/${secretId}`,
        });
      });
    await this.sm.addSecretVersion({
      parent: secret.name!,
      payload: { data: Buffer.from(password) },
    });

    // 2. ensure Storage prefix exists
    await this.storage.bucket(bucket).file(`${companyId}/.keep`).save(''); // zero-byte marker

    // 3. create SFTPGo user
    const userPayload = {
      username: secretId,
      password,
      home_dir: `/${bucket}/${companyId}`,
      permissions: ['list', 'upload', 'delete'],
    };
    const headers = { Authorization: `Bearer ${adminToken}` };
    const req$ = this.http.post(`${baseUrl}/api/v2/users`, userPayload, {
      headers,
    });
    await lastValueFrom(req$);

    this.logger.log(`Provisioned SFTP for company#${companyId}`);
    return { secretName: secret.name! };
  }

  // Remove SFTPGo user
  // 1. delete SFTPGo user
  // 2. delete SFTPGo secret
  // 3. delete Storage prefix
  //    - gs://erp-drops/{companyId}
  async remove(companyId: number) {
    if (!companyId) throw new Error('companyId not set');
    const bucket = this.config.get<string>('ERP_BUCKET'); // gs://erp-drops
    if (!bucket) throw new Error('ERP_BUCKET not set');
    const baseUrl = this.config.get<string>('SFTPGO_URL'); // http://sftp.internal:8080
    if (!baseUrl) throw new Error('SFTPGO_URL not set');
    const adminUser = this.config.get<string>('SFTPGO_ADMIN_USER');
    const adminPass = this.config.get<string>('SFTPGO_ADMIN_PASSWORD');
    if (!adminUser) throw new Error('SFTPGO_ADMIN_USER not set');
    if (!adminPass) throw new Error('SFTPGO_ADMIN_PASSWORD not set');
    const basicAuth = Buffer.from(`${adminUser}:${adminPass}`).toString(
      'base64',
    );
    const tokenRes$ = this.http.get(`${baseUrl}/api/v2/token`, {
      headers: { Authorization: `Basic ${basicAuth}` },
    });
    const tokenRes = await lastValueFrom(tokenRes$);
    const adminToken = tokenRes.data.access_token;
    if (!adminToken) throw new Error('Failed to retrieve SFTPGo token');
    const headers = { Authorization: `Bearer ${adminToken}` };
    const secretId = `sftp-${companyId}`;
    const req$ = this.http.delete(`${baseUrl}/api/v2/users/${secretId}`, {
      headers,
    });
    await lastValueFrom(req$);
    this.logger.log(`Deleted SFTP for company#${companyId}`);
    const secretParent = `projects/${this.config.get('GCP_PROJECT')}`;
    await this.sm
      .deleteSecret({ name: `${secretParent}/secrets/${secretId}` })
      .catch((err) => {
        if (err.code !== 5) throw err; // “not found” → ignore
        return;
      });
    await this.storage
      .bucket(bucket)
      .file(`${companyId}/.keep`)
      .delete()
      .catch((err) => {
        if (err.code !== 404) throw err; // “not found” → ignore
        return;
      });
    await this.storage.bucket(bucket).deleteFiles({ prefix: `${companyId}/` });
    this.logger.log(`Deleted SFTP secret for company#${companyId}`);
    return { secretName: `${secretParent}/secrets/${secretId}` };
  }

  // Add new method to create a user via POST /api/v2/users.
  async addUser(user: any) {
    // Remove recovery codes and TOTP configuration if provided.
    const { recovery_codes, totp_config, ...userPayload } = user;
    const baseUrl = this.config.get<string>('SFTPGO_URL');
    if (!baseUrl) throw new Error('SFTPGO_URL not set');
    // Use API key authentication
    const apiKey = this.config.get<string>('SFTPGO_API_KEY');
    if (!apiKey) throw new Error('SFTPGO_API_KEY not set');
    const headers = {
      'X-SFTPGO-API-KEY': apiKey,
    };
    const response$ = this.http.post(`${baseUrl}/api/v2/users`, userPayload, {
      headers,
    });
    const response = await lastValueFrom(response$);
    this.logger.log(`Added user ${userPayload.username}`);
    return response.data;
  }

  async deleteUserByUsername(username: string) {
    const baseUrl = this.config.get<string>('SFTPGO_URL');
    if (!baseUrl) throw new Error('SFTPGO_URL not set');
    const apiKey = this.config.get<string>('SFTPGO_API_KEY');
    if (!apiKey) throw new Error('SFTPGO_API_KEY not set');
    const headers = {
      'X-SFTPGO-API-KEY': apiKey,
    };
    const req$ = this.http.delete(`${baseUrl}/api/v2/users/${username}`, {
      headers,
    });
    const response = await lastValueFrom(req$);
    this.logger.log(`Deleted user ${username}`);
    return response.data;
  }

  async addApiKey(apiKeyData: any) {
    const baseUrl = this.config.get<string>('SFTPGO_URL');
    if (!baseUrl) throw new Error('SFTPGO_URL not set');
    const adminUser = this.config.get<string>('SFTPGO_ADMIN_USER');
    const adminPass = this.config.get<string>('SFTPGO_ADMIN_PASSWORD');
    if (!adminUser) throw new Error('SFTPGO_ADMIN_USER not set');
    if (!adminPass) throw new Error('SFTPGO_ADMIN_PASSWORD not set');
    const basicAuth = Buffer.from(`${adminUser}:${adminPass}`).toString(
      'base64',
    );
    const tokenRes$ = this.http.get(`${baseUrl}/api/v2/token`, {
      headers: { Authorization: `Basic ${basicAuth}` },
    });
    const tokenRes = await lastValueFrom(tokenRes$);
    const adminToken = tokenRes.data.access_token;
    if (!adminToken) throw new Error('Failed to retrieve SFTPGo token');

    const headers = { Authorization: `Bearer ${adminToken}` };
    const response$ = this.http.post(`${baseUrl}/api/v2/apikeys`, apiKeyData, {
      headers,
    });
    const response = await lastValueFrom(response$);
    this.logger.log(`Added API key ${apiKeyData.id}`);
    return response.data;
  }
}
