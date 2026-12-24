import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { type INestApplication, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { RestaurantsController } from './restaurants.controller.js';
import { RestaurantsService } from './restaurants.service.js';

describe('GET /v1/restaurants/michelin', () => {
  let app: INestApplication;
  const restaurants = [{
    id: 1, nameTh: 'ร้านทดสอบ', nameEn: null,
    michelinAwards: [{ year: 2025, level: 'Bib Gourmand' }],
  }];
  const service = {
    findMichelin: vi.fn().mockResolvedValue(restaurants),
    findOne: vi.fn(),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [RestaurantsController],
      providers: [{ provide: RestaurantsService, useValue: service }],
    }).compile();
    app = module.createNestApplication();
    app.enableVersioning({ type: VersioningType.URI });
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('returns award details without treating michelin as an id', async () => {
    const response = await request(app.getHttpServer())
      .get('/v1/restaurants/michelin')
      .expect(200);

    expect(response.body).toEqual(restaurants);
    expect(service.findMichelin).toHaveBeenCalledOnce();
    expect(service.findOne).not.toHaveBeenCalled();
  });
});
