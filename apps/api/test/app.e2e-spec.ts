import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect(({ body }) => {
        const payload = body as {
          productName: string;
          integrationMode: string;
        };

        expect(payload.productName).toBe('Veltrix Ads');
        expect(payload.integrationMode).toBe(
          'portal-shell-with-independent-ads-domain',
        );
      });
  });

  it('/health (GET)', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect(({ body }) => {
        const payload = body as {
          status: string;
          service: string;
        };

        expect(payload.status).toBe('ok');
        expect(payload.service).toBe('veltrix-ads-api');
      });
  });

  afterEach(async () => {
    await app.close();
  });
});
