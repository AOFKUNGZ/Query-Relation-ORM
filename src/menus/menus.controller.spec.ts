import { Test } from '@nestjs/testing';
import { INestApplication, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { MenusModule } from './menus.module.js';

const valid = {
  name: 'ข้าวไข่เจียว',
  shop: 'ร้านป้าแดง',
  sku: 'OMELET-001',
  category: 'rice',
  price: 40,
  spicyLevel: 0,
};

describe('MenusController (Zod validation)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [MenusModule],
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

  describe('GET /v1/menus', () => {
    it('applies default page=1, limit=10', async () => {
      const res = await http().get('/v1/menus').expect(200);
      expect(res.body.meta).toMatchObject({ page: 1, limit: 10 });
    });

    it('filters by category and maxPrice (coerced)', async () => {
      const res = await http()
        .get('/v1/menus?category=rice&maxPrice=50&limit=2')
        .expect(200);
      expect(res.body.meta).toMatchObject({ page: 1, limit: 2, total: 2 });
      expect(
        res.body.data.every((m: any) => m.category === 'rice' && m.price <= 50),
      ).toBe(true);
    });

    it('accepts maxPrice=0', async () => {
      const res = await http().get('/v1/menus?maxPrice=0').expect(200);
      expect(res.body.meta.total).toBe(0);
    });

    it.each([
      ['category=pizza', 'category'],
      ['maxPrice=-5', 'maxPrice'],
      ['maxPrice=abc', 'maxPrice'],
      ['maxPrice=10.5', 'maxPrice'],
      ['page=0', 'page'],
      ['limit=51', 'limit'],
    ])('rejects %s with 400', async (qs, field) => {
      const res = await http().get(`/v1/menus?${qs}`).expect(400);
      expectZodError(res.body, field);
    });
  });

  it('GET /search rejects missing q', async () => {
    const res = await http().get('/v1/menus/search').expect(400);
    expectZodError(res.body, 'q');
  });

  it('keeps the standard NestJS ParseIntPipe error for :id', async () => {
    const res = await http().get('/v1/menus/abc').expect(400);
    expect(res.body.errors).toBeUndefined();
    expect(res.body.statusCode).toBe(400);
  });

  describe('POST /v1/menus', () => {
    it('creates with a server-assigned id and trims text', async () => {
      const res = await http()
        .post('/v1/menus')
        .send({ ...valid, name: '  ข้าวไข่เจียว  ', shop: ' ร้านป้าแดง ' })
        .expect(201);
      expect(res.body).toMatchObject({
        id: 11,
        name: 'ข้าวไข่เจียว',
        shop: 'ร้านป้าแดง',
      });
    });

    it('rejects a client-supplied id', async () => {
      const res = await http()
        .post('/v1/menus')
        .send({ ...valid, id: 999 })
        .expect(400);
      expectZodError(res.body, 'body');
    });

    it.each([
      [{ name: '   ' }, 'name'],
      [{ name: 'ก'.repeat(121) }, 'name'],
      [{ sku: '   ' }, 'sku'],
      [{ sku: 'x'.repeat(21) }, 'sku'],
      [{ shop: '' }, 'shop'],
      [{ shop: 'ก'.repeat(61) }, 'shop'],
      [{ category: 'x'.repeat(31) }, 'category'],
      [{ price: -0.01 }, 'price'],
      [{ price: 1.999 }, 'price'],
      [{ price: '40' }, 'price'],
      [{ spicyLevel: -1 }, 'spicyLevel'],
      [{ spicyLevel: 6 }, 'spicyLevel'],
    ])('rejects %j with 400', async (override, field) => {
      const res = await http()
        .post('/v1/menus')
        .send({ ...valid, ...override })
        .expect(400);
      expectZodError(res.body, field);
    });

    it.each(['drink', 'dessert'])(
      "rejects category '%s' with spicyLevel > 0",
      async (category) => {
        const res = await http()
          .post('/v1/menus')
          .send({ ...valid, category, spicyLevel: 2 })
          .expect(400);
        expectZodError(res.body, 'spicyLevel');
      },
    );

    it("accepts category 'drink' with spicyLevel 0", async () => {
      await http()
        .post('/v1/menus')
        .send({ ...valid, category: 'drink', spicyLevel: 0 })
        .expect(201);
    });
  });

  it('returns 409 with a sku field error when SKU is duplicated', async () => {
    const res = await http()
      .post('/v1/menus')
      .send({ ...valid, sku: 'MENU-0001' })
      .expect(409);
    expect(res.body.errors).toEqual([
      expect.objectContaining({ field: 'sku' }),
    ]);
  });

  describe('PATCH /v1/menus/:id', () => {
    it('updates a single field', async () => {
      const res = await http()
        .patch('/v1/menus/1')
        .send({ price: 55 })
        .expect(200);
      expect(res.body).toMatchObject({ id: 1, price: 55 });
    });

    it('returns 404 instead of 500 for a missing menu', async () => {
      await http().patch('/v1/menus/999').send({ name: 'missing' }).expect(404);
    });

    it('rejects an empty body {}', async () => {
      const res = await http().patch('/v1/menus/1').send({}).expect(400);
      expectZodError(res.body, 'body');
    });

    it('rejects changing id', async () => {
      const res = await http()
        .patch('/v1/menus/1')
        .send({ id: 50 })
        .expect(400);
      expectZodError(res.body, 'body');
    });

    it("rejects category 'drink' on a menu whose spicyLevel is > 0", async () => {
      const res = await http()
        .patch('/v1/menus/1')
        .send({ category: 'drink' })
        .expect(400);
      expectZodError(res.body, 'spicyLevel');
      const after = await http().get('/v1/menus/1').expect(200);
      expect(after.body.category).toBe('rice');
    });

    it('rejects raising spicyLevel on a dessert', async () => {
      const res = await http()
        .patch('/v1/menus/9')
        .send({ spicyLevel: 2 })
        .expect(400);
      expectZodError(res.body, 'spicyLevel');
    });

    it("allows category 'drink' together with spicyLevel 0", async () => {
      await http()
        .patch('/v1/menus/1')
        .send({ category: 'drink', spicyLevel: 0 })
        .expect(200);
    });
  });
});
