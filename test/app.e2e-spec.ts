import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.enableVersioning({ type: VersioningType.URI });
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('removes a book from subsequent book listings', async () => {
    const initialResponse = await request(app.getHttpServer())
      .get('/v1/books')
      .expect(200);
    const bookId = initialResponse.body.data[0].id;

    await request(app.getHttpServer()).delete(`/v1/books/${bookId}`).expect(204);

    const remainingResponse = await request(app.getHttpServer())
      .get('/v1/books?limit=50')
      .expect(200);

    expect(remainingResponse.body.data).not.toContainEqual(
      expect.objectContaining({ id: bookId }),
    );
    expect(remainingResponse.body.meta.total).toBe(
      initialResponse.body.meta.total - 1,
    );
  });

  it('returns only books whose title or author matches a Thai search query', async () => {
    const response = await request(app.getHttpServer())
      .get('/v1/books/search')
      .query({ q: 'ฐานข้อมูล' })
      .expect(200);

    expect(response.body.data.map((book: { id: number }) => book.id)).toEqual([
      4, 10,
    ]);
  });

  it('includes a created book in subsequent listings', async () => {
    const createdResponse = await request(app.getHttpServer())
      .post('/v1/books')
      .send({
        title: 'หนังสือทดสอบ',
        author: 'ผู้เขียนทดสอบ',
        category: 'testing',
        price: 100,
        year: 2569,
      })
      .expect(201);

    const listResponse = await request(app.getHttpServer())
      .get('/v1/books?limit=50')
      .expect(200);

    expect(listResponse.body.data).toContainEqual(
      expect.objectContaining({ id: createdResponse.body.id }),
    );
  });

  afterEach(async () => {
    await app.close();
  });
});
