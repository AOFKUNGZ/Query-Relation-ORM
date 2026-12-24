import { Test } from '@nestjs/testing';
import { INestApplication, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { EquipmentsModule } from './equipments.module.js';

const valid = {
  name: 'Raspberry Pi Camera Module 3',
  category: 'camera',
  status: 'available',
  pricePerDay: 50,
  year: 2566,
};

describe('EquipmentsController (Zod validation)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [EquipmentsModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.enableVersioning({ type: VersioningType.URI });
    await app.init();
  });

  afterEach(() => app.close());

  const http = () => request(app.getHttpServer());

  function expectZodError(body: any, field: string) {
    expect(body.statusCode).toBe(400);
    expect(typeof body.message).toBe('string');
    expect(body.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ field })]),
    );
  }

  describe('GET /v1/equipments', () => {
    it('applies default page=1, limit=10', async () => {
      const res = await http().get('/v1/equipments').expect(200);
      expect(res.body.meta).toMatchObject({ page: 1, limit: 10 });
    });

    it('filters by category and coerces page/limit', async () => {
      const res = await http()
        .get('/v1/equipments?category=camera&page=1&limit=2')
        .expect(200);
      expect(res.body.meta).toMatchObject({ page: 1, limit: 2, total: 3 });
      expect(res.body.data.every((e: any) => e.category === 'camera')).toBe(
        true,
      );
    });

    it.each([
      ['category=phone', 'category'],
      ['page=0', 'page'],
      ['limit=51', 'limit'],
      ['limit=0', 'limit'],
      ['page=abc', 'page'],
    ])('rejects %s with 400', async (qs, field) => {
      const res = await http().get(`/v1/equipments?${qs}`).expect(400);
      expectZodError(res.body, field);
    });
  });

  it('GET /search rejects missing q', async () => {
    const res = await http().get('/v1/equipments/search').expect(400);
    expectZodError(res.body, 'q');
  });

  it('keeps the standard NestJS ParseIntPipe error for :id', async () => {
    const res = await http().get('/v1/equipments/abc').expect(400);
    expect(res.body.errors).toBeUndefined();
    expect(res.body.statusCode).toBe(400);
  });

  describe('POST /v1/equipments', () => {
    it('creates with a server-assigned id and trims name', async () => {
      const res = await http()
        .post('/v1/equipments')
        .send({ ...valid, name: '  Pi Cam  ' })
        .expect(201);
      expect(res.body).toMatchObject({ id: 11, name: 'Pi Cam' });
    });

    it('rejects a client-supplied id', async () => {
      const res = await http()
        .post('/v1/equipments')
        .send({ ...valid, id: 999 })
        .expect(400);
      expectZodError(res.body, 'body');
    });

    it.each([
      [{ name: '   ' }, 'name'],
      [{ name: 'x'.repeat(121) }, 'name'],
      [{ category: 'drone' }, 'category'],
      [{ status: 'lost' }, 'status'],
      [{ pricePerDay: 5001 }, 'pricePerDay'],
      [{ pricePerDay: 10.5 }, 'pricePerDay'],
      [{ year: 2549 }, 'year'],
      [{ year: 2570 }, 'year'],
      [{ pricePerDay: '50' }, 'pricePerDay'],
    ])('rejects %j with 400', async (override, field) => {
      const res = await http()
        .post('/v1/equipments')
        .send({ ...valid, ...override })
        .expect(400);
      expectZodError(res.body, field);
    });

    it("rejects status 'repair' with pricePerDay > 0", async () => {
      const res = await http()
        .post('/v1/equipments')
        .send({ ...valid, status: 'repair', pricePerDay: 100 })
        .expect(400);
      expectZodError(res.body, 'pricePerDay');
    });

    it("accepts status 'repair' with pricePerDay 0", async () => {
      await http()
        .post('/v1/equipments')
        .send({ ...valid, status: 'repair', pricePerDay: 0 })
        .expect(201);
    });
  });

  describe('PATCH /v1/equipments/:id', () => {
    it('updates a single field', async () => {
      const res = await http()
        .patch('/v1/equipments/3')
        .send({ status: 'borrowed' })
        .expect(200);
      expect(res.body).toMatchObject({ id: 3, status: 'borrowed' });
    });

    it('rejects an empty body {}', async () => {
      const res = await http().patch('/v1/equipments/3').send({}).expect(400);
      expectZodError(res.body, 'body');
    });

    it('rejects changing id', async () => {
      const res = await http()
        .patch('/v1/equipments/3')
        .send({ id: 50 })
        .expect(400);
      expectZodError(res.body, 'body');
    });

    it("rejects status 'repair' on an item whose current price is > 0", async () => {
      const res = await http()
        .patch('/v1/equipments/1')
        .send({ status: 'repair' })
        .expect(400);
      expectZodError(res.body, 'pricePerDay');
      const after = await http().get('/v1/equipments/1').expect(200);
      expect(after.body.status).toBe('available');
    });

    it('rejects setting a price on an item under repair', async () => {
      const res = await http()
        .patch('/v1/equipments/4')
        .send({ pricePerDay: 100 })
        .expect(400);
      expectZodError(res.body, 'pricePerDay');
    });

    it("allows status 'repair' together with pricePerDay 0", async () => {
      await http()
        .patch('/v1/equipments/1')
        .send({ status: 'repair', pricePerDay: 0 })
        .expect(200);
    });
  });
});
