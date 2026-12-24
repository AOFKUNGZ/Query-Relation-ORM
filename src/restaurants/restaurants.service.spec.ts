import { describe, expect, it, vi } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { QueryRestaurantsSchema } from './restaurant.schema.js';
import { RestaurantsService } from './restaurants.service.js';

describe('RestaurantsService.findMichelin', () => {
  it('selects only awarded restaurants with the years and levels of their awards', async () => {
    const restaurants = [{
      id: 1, nameTh: 'ร้านทดสอบ', nameEn: null,
      michelinAwards: [{ year: 2025, level: 'Bib Gourmand' }, { year: 2024, level: null }],
    }];
    const findMany = vi.fn().mockResolvedValue(restaurants);
    const service = new RestaurantsService({
      restaurant: { findMany },
    } as unknown as PrismaService);

    expect(await service.findMichelin()).toEqual(restaurants);
    expect(findMany).toHaveBeenCalledWith({
      where: { michelinAwards: { some: {} } },
      orderBy: { id: 'asc' },
      select: {
        id: true, nameTh: true, nameEn: true,
        michelinAwards: {
          select: { year: true, level: true },
          orderBy: [{ year: 'desc' }, { id: 'asc' }],
        },
      },
    });
  });

  it('returns an empty array when no restaurants have awards', async () => {
    const service = new RestaurantsService({
      restaurant: { findMany: vi.fn().mockResolvedValue([]) },
    } as unknown as PrismaService);

    await expect(service.findMichelin()).resolves.toEqual([]);
  });
});

describe('RestaurantsService.remove', () => {
  function setup() {
    const deleteRestaurant = vi.fn();
    const service = new RestaurantsService({
      restaurant: { delete: deleteRestaurant },
    } as unknown as PrismaService);
    return { service, deleteRestaurant };
  }

  it('deletes the restaurant with the requested id', async () => {
    const { service, deleteRestaurant } = setup();
    deleteRestaurant.mockResolvedValue({ id: 1 });

    await expect(service.remove(1)).resolves.toBeUndefined();
    expect(deleteRestaurant).toHaveBeenCalledWith({ where: { id: 1 } });
  });

  it('returns HTTP 409 when another table references the restaurant', async () => {
    const { service, deleteRestaurant } = setup();
    deleteRestaurant.mockRejectedValue(new Prisma.PrismaClientKnownRequestError(
      'Foreign key constraint failed', { code: 'P2003', clientVersion: '7.10.1' },
    ));

    const error = await service.remove(1).catch((error: unknown) => error);
    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getStatus()).toBe(409);
    expect((error as ConflictException).getResponse()).toEqual({
      statusCode: 409,
      message: 'ลบไม่ได้เพราะมีข้อมูลอื่นอ้างถึงอยู่',
      errors: [{ field: 'id', message: 'ยังมีข้อมูลในตารางอื่นอ้างถึงแถวนี้' }],
    });
  });

  it('returns HTTP 404 when the restaurant does not exist', async () => {
    const { service, deleteRestaurant } = setup();
    deleteRestaurant.mockRejectedValue(new Prisma.PrismaClientKnownRequestError(
      'Record not found', { code: 'P2025', clientVersion: '7.10.1' },
    ));

    await expect(service.remove(999)).rejects.toThrow(NotFoundException);
    await expect(service.remove(999)).rejects.toThrow('ไม่พบร้านอาหารรหัส 999');
  });

  it.each([
    new Error('Database unavailable'),
    new Prisma.PrismaClientKnownRequestError(
      'Other database error', { code: 'P2002', clientVersion: '7.10.1' },
    ),
  ])('preserves unrelated errors: %s', async (error) => {
    const { service, deleteRestaurant } = setup();
    deleteRestaurant.mockRejectedValue(error);

    await expect(service.remove(1)).rejects.toBe(error);
  });
});

describe('RestaurantsService.findOne', () => {
  it('returns restaurant fields with district, province and region names', async () => {
    const findUnique = vi.fn().mockResolvedValue({
      id: 1,
      nameTh: 'ร้านทดสอบ',
      districtId: 10,
      address: null,
      district: {
        name: 'เมืองภูเก็ต',
        province: { name: 'ภูเก็ต', region: { name: 'ภาคใต้' } },
      },
    });
    const service = new RestaurantsService({
      restaurant: { findUnique },
    } as unknown as PrismaService);

    expect(await service.findOne(1)).toEqual({
      id: 1,
      nameTh: 'ร้านทดสอบ',
      districtId: 10,
      address: null,
      district: 'เมืองภูเก็ต',
      province: 'ภูเก็ต',
      region: 'ภาคใต้',
    });
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 1 },
      include: {
        district: {
          select: {
            name: true,
            province: { select: { name: true, region: { select: { name: true } } } },
          },
        },
      },
    });
  });

  it('throws HTTP 404 with the requested id when the restaurant is missing', async () => {
    const service = new RestaurantsService({
      restaurant: { findUnique: vi.fn().mockResolvedValue(null) },
    } as unknown as PrismaService);

    const error = await service.findOne(999).catch((error: unknown) => error);
    expect(error).toBeInstanceOf(NotFoundException);
    expect((error as NotFoundException).getStatus()).toBe(404);
    expect((error as NotFoundException).message).toBe('ไม่พบร้านอาหารรหัส 999');
  });
});

describe('restaurant pagination validation', () => {
  it('defaults page and limit and converts query strings', () => {
    expect(QueryRestaurantsSchema.parse({})).toEqual({ page: 1, limit: 10, michelinOnly: false });
    expect(QueryRestaurantsSchema.parse({ page: '2', limit: '50' }))
      .toEqual({ page: 2, limit: 50, michelinOnly: false });
  });

  it('trims the search query and rejects queries shorter than two characters', () => {
    expect(QueryRestaurantsSchema.parse({ q: ' ครัว ' }).q).toBe('ครัว');
    expect(QueryRestaurantsSchema.safeParse({ q: ' ' }).success).toBe(false);
    expect(QueryRestaurantsSchema.safeParse({ q: 'ก' }).success).toBe(false);
  });

  it.each([
    { page: '0' }, { page: '1.5' }, { page: 'abc' },
    { limit: '0' }, { limit: '51' }, { limit: '1.5' },
  ])('rejects invalid pagination %j', (query) => {
    expect(QueryRestaurantsSchema.safeParse(query).success).toBe(false);
  });
});

describe('RestaurantsService.findAll', () => {
  function setup(total: number) {
    const restaurant = {
      count: vi.fn().mockResolvedValue(total),
      findMany: vi.fn().mockResolvedValue([{
        id: 11, nameTh: 'ครัวทดสอบ', nameEn: null,
        district: { name: 'เมืองภูเก็ต', province: { name: 'ภูเก็ต' } },
        foodTypes: [{ foodType: { name: 'Seafood' } }],
        _count: { michelinAwards: 1 },
      }]),
    };
    const prisma = {
      restaurant,
    };
    const service = new RestaurantsService(prisma as unknown as PrismaService);
    return { service, restaurant };
  }

  it('returns the requested page and pagination metadata', async () => {
    const { service, restaurant } = setup(21);
    expect(await service.findAll(QueryRestaurantsSchema.parse({ page: 2, limit: 10 }))).toEqual({
      data: [{
        id: 11, nameTh: 'ครัวทดสอบ', nameEn: null,
        district: 'เมืองภูเก็ต', province: 'ภูเก็ต',
        foodTypes: ['Seafood'], michelinCount: 1,
      }],
      meta: { page: 2, limit: 10, total: 21, totalPages: 3 },
    });
    expect(restaurant.count).toHaveBeenCalledWith({ where: {} });
    expect(restaurant.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {}, skip: 10, take: 10, orderBy: { id: 'asc' },
    }));
  });

  it.each([
    { q: 'ครัว' },
    { q: 'ครัว', province: 'ภูเก็ต', foodType: 'Seafood', michelinOnly: 'true' },
  ])('uses the same search filters for the count and page: %j', async (filters) => {
    const { service, restaurant } = setup(21);
    const result = await service.findAll(QueryRestaurantsSchema.parse({
      ...filters, page: 1, limit: 20,
    }));
    const where = {
      nameTh: { startsWith: 'ครัว' },
      ...('province' in filters ? { district: { province: { name: 'ภูเก็ต' } } } : {}),
      ...('foodType' in filters ? { foodTypes: { some: { foodType: { name: 'Seafood' } } } } : {}),
      ...('michelinOnly' in filters ? { michelinAwards: { some: {} } } : {}),
    };
    expect(restaurant.count).toHaveBeenCalledWith({ where });
    expect(restaurant.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where, skip: 0, take: 20,
    }));
    expect(result.meta).toEqual({ page: 1, limit: 20, total: 21, totalPages: 2 });
  });

  it.each([0, 10])('returns an empty page when total is %i and page is out of range', async (total) => {
    const { service, restaurant } = setup(total);
    expect(await service.findAll(QueryRestaurantsSchema.parse({ page: 2, limit: 10 }))).toEqual({
      data: [], meta: { page: 2, limit: 10, total, totalPages: Math.ceil(total / 10) },
    });
    expect(restaurant.findMany).not.toHaveBeenCalled();
  });
});
