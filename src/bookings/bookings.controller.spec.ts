import { Test } from '@nestjs/testing';
import { INestApplication, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { BookingsModule } from './bookings.module.js';

const valid = {
  room: 'R401',
  bookedBy: 'สิรินทร์ ใจงาม',
  date: '2026-12-15',
  startHour: 10,
  hours: 2,
};

describe('BookingsController (Zod validation)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [BookingsModule],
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

  describe('GET /v1/bookings', () => {
    it('applies default page=1, limit=10', async () => {
      const res = await http().get('/v1/bookings').expect(200);
      expect(res.body.meta).toMatchObject({ page: 1, limit: 10 });
    });

    it('filters by room and date', async () => {
      const res = await http()
        .get('/v1/bookings?room=R301&date=2026-12-10&limit=5')
        .expect(200);
      expect(res.body.meta).toMatchObject({ limit: 5, total: 2 });
    });

    it.each([
      ['room=R999', 'room'],
      ['date=10-12-2026', 'date'],
      ['date=2026-02-31', 'date'],
      ['page=0', 'page'],
      ['limit=51', 'limit'],
    ])('rejects %s with 400', async (qs, field) => {
      const res = await http().get(`/v1/bookings?${qs}`).expect(400);
      expectZodError(res.body, field);
    });
  });

  it('GET /search rejects missing q', async () => {
    const res = await http().get('/v1/bookings/search').expect(400);
    expectZodError(res.body, 'q');
  });

  it('keeps the standard NestJS ParseIntPipe error for :id', async () => {
    const res = await http().get('/v1/bookings/abc').expect(400);
    expect(res.body.errors).toBeUndefined();
    expect(res.body.statusCode).toBe(400);
  });

  describe('POST /v1/bookings', () => {
    it('creates with a server-assigned id and trims bookedBy', async () => {
      const res = await http()
        .post('/v1/bookings')
        .send({ ...valid, bookedBy: '  สิรินทร์ ใจงาม  ' })
        .expect(201);
      expect(res.body).toMatchObject({ id: 11, bookedBy: 'สิรินทร์ ใจงาม' });
    });

    it('accepts a leap day 2028-02-29 and end hour exactly 20', async () => {
      await http()
        .post('/v1/bookings')
        .send({ ...valid, date: '2028-02-29', startHour: 16, hours: 4 })
        .expect(201);
    });

    it('rejects a client-supplied id', async () => {
      const res = await http()
        .post('/v1/bookings')
        .send({ ...valid, id: 999 })
        .expect(400);
      expectZodError(res.body, 'body');
    });

    it.each([
      [{ room: 'R999' }, 'room'],
      [{ bookedBy: '   ' }, 'bookedBy'],
      [{ bookedBy: 'ก'.repeat(81) }, 'bookedBy'],
      [{ date: '15/12/2026' }, 'date'],
      [{ date: '2026-02-31' }, 'date'],
      [{ date: '2026-02-29' }, 'date'],
      [{ date: '2026-13-01' }, 'date'],
      [{ startHour: 7 }, 'startHour'],
      [{ startHour: 19 }, 'startHour'],
      [{ startHour: 9.5 }, 'startHour'],
      [{ hours: 0 }, 'hours'],
      [{ hours: 5 }, 'hours'],
      [{ hours: '2' }, 'hours'],
    ])('rejects %j with 400', async (override, field) => {
      const res = await http()
        .post('/v1/bookings')
        .send({ ...valid, ...override })
        .expect(400);
      expectZodError(res.body, field);
    });

    it('rejects an end hour past 20 (startHour + hours > 20)', async () => {
      const res = await http()
        .post('/v1/bookings')
        .send({ ...valid, startHour: 18, hours: 3 })
        .expect(400);
      expectZodError(res.body, 'hours');
    });
  });

  describe('PATCH /v1/bookings/:id', () => {
    it('updates a single field', async () => {
      const res = await http()
        .patch('/v1/bookings/1')
        .send({ hours: 3 })
        .expect(200);
      expect(res.body).toMatchObject({ id: 1, hours: 3 });
    });

    it('rejects an empty body {}', async () => {
      const res = await http().patch('/v1/bookings/1').send({}).expect(400);
      expectZodError(res.body, 'body');
    });

    it('rejects changing id', async () => {
      const res = await http()
        .patch('/v1/bookings/1')
        .send({ id: 50 })
        .expect(400);
      expectZodError(res.body, 'body');
    });

    it('rejects extending a booking past 20 using its stored startHour', async () => {
      // การจองรหัส 10 เริ่ม 18 นาฬิกา → hours 4 สิ้นสุด 22
      const res = await http()
        .patch('/v1/bookings/10')
        .send({ hours: 4 })
        .expect(400);
      expectZodError(res.body, 'hours');
      const after = await http().get('/v1/bookings/10').expect(200);
      expect(after.body.hours).toBe(1);
    });

    it('rejects moving startHour so the stored hours end past 20', async () => {
      // การจองรหัส 4 ใช้ 4 ชั่วโมง → เริ่ม 17 สิ้นสุด 21
      const res = await http()
        .patch('/v1/bookings/4')
        .send({ startHour: 17 })
        .expect(400);
      expectZodError(res.body, 'hours');
    });
  });
});
