import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

describe('Taller (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    process.env.DATABASE_URL =
      process.env.DATABASE_URL ??
      'postgresql://dte:dte_dev@localhost:5433/dte_dev';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('v1');
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('rutas de taller requieren JWT', async () => {
    await request(app.getHttpServer())
      .get('/v1/taller/agenda')
      .expect(401);

    await request(app.getHttpServer())
      .get('/v1/taller/ordenes')
      .expect(401);
  });
});